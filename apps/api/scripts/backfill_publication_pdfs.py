"""Backfill full-text documents for the bulk-imported publications.

The publications seeded from bibliographic exports (seed_publications.py /
import_scopus_export.py) have no file attached, so every public detail page
falls back to a disabled "Download PDF" button. This script fills that gap
for the subset that is legally hostable:

  - Open-access papers -> download the free full-text PDF from OpenAlex /
    Unpaywall and store it in MinIO exactly like a manual upload (real
    inline view + download on the site).
  - Everything else -> record the best free-to-read URL we can find in
    `publications.oa_url` (an OA landing page). The detail page uses that,
    then the DOI, then Scopus/OpenAlex, so it always has a working
    "Read full text" action.

Both APIs are free and need no key (Unpaywall wants a contact email — it
falls back to OpenAlex-only if none is available). Nothing here is ever
published or altered beyond attaching a file / setting oa_url; publications
keep their existing status.

Run (from apps/api, with MinIO + Postgres up):

    python scripts/backfill_publication_pdfs.py --email you@lab.tn

Safe to interrupt and re-run — it commits per publication and only ever
looks at rows that still have no attached file, so a re-run just resumes.

    --limit N        stop after N publications (newest first)
    --min-year YYYY  only publications from this year onward
    --dry-run        resolve + print the decision, write nothing
    --email ADDR     contact email for Unpaywall / the OpenAlex polite pool
                     (defaults to settings.openalex_mailto)
    --sleep SECONDS  pause between publications (default 0.2)
"""

import argparse
import sys
import time
import uuid
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import storage  # noqa: E402
from app.config import settings  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.document_processing import DocumentProcessingError, extract_pdf_info  # noqa: E402
from app.models import Media, Publication  # noqa: E402
from app.publication_discovery import (  # noqa: E402  (reuse the discovery job's tuned HTTP helpers)
    _build_session,
    _get_with_retry,
    _normalize_doi,
    _openalex_params,
)

OPENALEX_WORK_BY_DOI_URL = "https://api.openalex.org/works/doi:{doi}"
UNPAYWALL_URL = "https://api.unpaywall.org/v2/{doi}"

# A repository / publisher CDN is far likelier to hand a plain script the
# real PDF if the request looks like a browser.
_BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/125.0 Safari/537.36"
)


def _first(*values: str | None) -> str | None:
    for value in values:
        if value and value.strip():
            return value.strip()
    return None


def _is_bare_doi_url(url: str | None, doi: str) -> bool:
    """OpenAlex/Unpaywall often report `https://doi.org/<doi>` as the "OA
    landing page" when they have nothing better. Storing that as oa_url is
    pointless — the detail page already falls back to the DOI on its own, and
    labelling it "open access" would be misleading."""
    if not url:
        return False
    normalized = url.strip().lower().rstrip("/")
    doi = doi.lower().rstrip("/")
    return normalized in {f"https://doi.org/{doi}", f"http://doi.org/{doi}",
                          f"https://dx.doi.org/{doi}", f"http://dx.doi.org/{doi}"}


def _openalex_oa_targets(session: requests.Session, doi: str) -> tuple[str | None, str | None]:
    """(direct pdf url, landing/oa page url) from OpenAlex for this DOI, or
    (None, None) if OpenAlex doesn't know it or reports no OA copy."""
    try:
        resp = _get_with_retry(
            session, OPENALEX_WORK_BY_DOI_URL.format(doi=doi), params=_openalex_params(), timeout=20
        )
    except requests.RequestException:
        return None, None

    work = resp.json() or {}
    best = work.get("best_oa_location") or {}
    primary = work.get("primary_location") or {}
    open_access = work.get("open_access") or {}
    locations = work.get("locations") or []

    pdf_url = _first(
        best.get("pdf_url"),
        *[loc.get("pdf_url") for loc in locations if loc.get("is_oa")],
        primary.get("pdf_url") if primary.get("is_oa") else None,
    )
    landing_url = _first(
        best.get("landing_page_url"),
        open_access.get("oa_url"),
        *[loc.get("landing_page_url") for loc in locations if loc.get("is_oa")],
        primary.get("landing_page_url") if primary.get("is_oa") else None,
    )
    return pdf_url, landing_url


def _unpaywall_oa_targets(session: requests.Session, doi: str, email: str) -> tuple[str | None, str | None]:
    try:
        resp = session.get(UNPAYWALL_URL.format(doi=doi), params={"email": email}, timeout=20)
        if resp.status_code != 200:
            return None, None
        data = resp.json() or {}
    except (requests.RequestException, ValueError):
        return None, None

    if not data.get("is_oa"):
        return None, None
    locs = [loc for loc in (data.get("oa_locations") or []) if loc]
    best = data.get("best_oa_location") or (locs[0] if locs else {})
    pdf_url = _first(best.get("url_for_pdf"), *[loc.get("url_for_pdf") for loc in locs])
    landing_url = _first(best.get("url"), best.get("url_for_landing_page"), *[loc.get("url") for loc in locs])
    return pdf_url, landing_url


def _download_pdf(session: requests.Session, url: str, cap_bytes: int) -> bytes | None:
    """Fetch `url` and return its bytes only if it really is a PDF within the
    size cap — many advertised `pdf_url`s actually serve an HTML paywall."""
    try:
        resp = session.get(
            url, headers={"User-Agent": _BROWSER_UA, "Accept": "application/pdf,*/*"},
            stream=True, timeout=30, allow_redirects=True,
        )
        resp.raise_for_status()
        chunks: list[bytes] = []
        total = 0
        for chunk in resp.iter_content(64 * 1024):
            if not chunk:
                continue
            chunks.append(chunk)
            total += len(chunk)
            if total > cap_bytes:
                print(f"      oversized (> {cap_bytes // (1024 * 1024)}MB) — skipping this PDF url")
                return None
    except requests.RequestException as exc:
        print(f"      download failed: {str(exc)[:160]}")
        return None

    data = b"".join(chunks)
    if b"%PDF-" not in data[:1024]:
        print("      not a PDF (looks like an HTML page) — skipping this PDF url")
        return None
    return data


def _mirror_pdf(db, pub: Publication, data: bytes) -> bool:
    """Store `data` in MinIO, create the Media row(s), point the publication
    at them. Returns False if the bytes can't be parsed as a PDF."""
    try:
        info = extract_pdf_info(data)
    except DocumentProcessingError as exc:
        print(f"      PDF unreadable: {str(exc)[:160]}")
        return False

    prefix = f"publications/{uuid.uuid4()}"
    pdf_key = f"{prefix}/document.pdf"
    storage.upload_bytes(pdf_key, data, "application/pdf")
    file_media = Media(
        bucket=settings.minio_bucket, object_key=pdf_key,
        original_filename=f"{pub.slug or pub.id}.pdf",
        mime_type="application/pdf", size_bytes=len(data),
        page_count=info.page_count, uploaded_by=None,
    )
    db.add(file_media)

    cover_media = None
    if info.cover_png and not pub.cover_image_media_id:
        cover_key = f"{prefix}/cover.png"
        storage.upload_bytes(cover_key, info.cover_png, "image/png")
        cover_media = Media(
            bucket=settings.minio_bucket, object_key=cover_key, original_filename="cover.png",
            mime_type="image/png", size_bytes=len(info.cover_png), uploaded_by=None,
        )
        db.add(cover_media)

    db.flush()
    pub.file_media_id = file_media.id
    if cover_media is not None:
        pub.cover_image_media_id = cover_media.id
    return True


def main() -> None:
    # Titles carry non-latin-1 characters (Greek, maths symbols); on Windows a
    # redirected stdout defaults to cp1252 and `print` would crash on them.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--min-year", type=int, default=None)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--email", default=settings.openalex_mailto)
    parser.add_argument("--sleep", type=float, default=0.2)
    args = parser.parse_args()

    email = (args.email or "").strip() or None
    if not email:
        print("No --email / settings.openalex_mailto — Unpaywall will be skipped (OpenAlex only).")

    cap_bytes = settings.max_upload_size_mb * 1024 * 1024
    session = _build_session()

    db = SessionLocal()
    try:
        query = db.query(Publication.id).filter(
            Publication.status == "confirmed", Publication.file_media_id.is_(None)
        )
        if args.min_year:
            query = query.filter(Publication.publication_date.is_not(None))
        query = query.order_by(Publication.publication_date.desc().nulls_last())
        pub_ids = [pid for (pid,) in query.all()]
    finally:
        db.close()

    stats = dict(scanned=0, mirrored=0, oa_link_only=0, no_oa=0, skipped_no_doi=0, errors=0)
    processed = 0

    for pid in pub_ids:
        if args.limit is not None and processed >= args.limit:
            break

        db = SessionLocal()
        try:
            pub = db.get(Publication, pid)
            if pub is None or pub.file_media_id is not None:
                continue
            if args.min_year and (not pub.publication_date or pub.publication_date.year < args.min_year):
                continue

            processed += 1
            stats["scanned"] += 1
            doi = _normalize_doi(pub.doi)
            print(f"[{processed}] {pub.title[:80]}  (doi: {doi or '—'})")

            if not doi:
                stats["skipped_no_doi"] += 1
                continue

            pdf_url, landing_url = _openalex_oa_targets(session, doi)
            if not pdf_url and email:
                up_pdf, up_landing = _unpaywall_oa_targets(session, doi, email)
                pdf_url = pdf_url or up_pdf
                landing_url = landing_url or up_landing

            if _is_bare_doi_url(landing_url, doi):
                landing_url = None  # the page already falls back to the DOI itself

            if not pdf_url and not landing_url:
                stats["no_oa"] += 1
                print("      no open-access copy found")
                continue

            if args.dry_run:
                if pdf_url:
                    stats["mirrored"] += 1
                    print(f"      would mirror PDF: {pdf_url}")
                else:
                    stats["oa_link_only"] += 1
                    print(f"      would set oa_url: {landing_url}")
                continue

            mirrored = False
            if pdf_url:
                data = _download_pdf(session, pdf_url, cap_bytes)
                if data is not None:
                    mirrored = _mirror_pdf(db, pub, data)

            if mirrored:
                pub.oa_url = pub.oa_url or pdf_url or landing_url
                stats["mirrored"] += 1
                print("      mirrored to MinIO")
            elif landing_url or pdf_url:
                pub.oa_url = landing_url or pdf_url
                stats["oa_link_only"] += 1
                print(f"      set oa_url: {pub.oa_url}")
            else:
                stats["no_oa"] += 1

            db.commit()
        except Exception as exc:  # one bad publication must not abort the run
            db.rollback()
            stats["errors"] += 1
            print(f"      error: {str(exc)[:200]}")
        finally:
            db.close()

        time.sleep(args.sleep)

    print(
        "\nDone. "
        f"scanned {stats['scanned']}, mirrored {stats['mirrored']}, "
        f"oa_url only {stats['oa_link_only']}, no OA {stats['no_oa']}, "
        f"no DOI {stats['skipped_no_doi']}, errors {stats['errors']}."
    )


if __name__ == "__main__":
    main()
