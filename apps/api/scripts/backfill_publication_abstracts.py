"""Backfill missing abstracts for publications from OpenAlex, then Crossref.

The publications seeded from bibliographic exports (seed_publications.py /
import_scopus_export.py) mostly have no `abstract` — Scopus doesn't include
one in the CSV/RIS export. The public listing and detail pages now always
show *some* description (a sentence generated from the metadata when nothing
better exists — see apps/web/lib/publicationSummary.ts), but a real abstract
is much better. This script fills it in for the subset OpenAlex/Crossref can
supply.

For every confirmed publication that has a DOI but no abstract:
  1. look the work up on OpenAlex (free, no key, CC0) and reconstruct the
     abstract from its `abstract_inverted_index` ({word: [positions]});
  2. if OpenAlex has none, fall back to Crossref, whose `message.abstract`
     is JATS XML (<jats:p>…</jats:p>) — strip the tags to plain text.
Nothing else on the row is touched, and the publication keeps its existing
status.

Run (from apps/api, with Postgres up):

    python scripts/backfill_publication_abstracts.py --email you@lab.tn

Safe to interrupt and re-run — it commits per publication and only looks at
rows that still have no abstract, so a re-run just resumes.

    --limit N        stop after N publications (newest first)
    --min-year YYYY  only publications from this year onward
    --max-chars N    truncate very long abstracts to N characters (default 2000)
    --dry-run        fetch + print what would be written, change nothing
    --email ADDR     contact email for the OpenAlex polite pool
                     (defaults to settings.openalex_mailto)
    --sleep SECONDS  pause between publications (default 0.2)
"""

import argparse
import re
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import settings  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.models import Publication  # noqa: E402
from app.publication_discovery import (  # noqa: E402  (reuse the discovery job's tuned HTTP helpers)
    _build_session,
    _get_with_retry,
    _normalize_doi,
    _openalex_params,
    _reconstruct_abstract,
)

OPENALEX_WORK_BY_DOI_URL = "https://api.openalex.org/works/doi:{doi}"
CROSSREF_WORK_BY_DOI_URL = "https://api.crossref.org/works/{doi}"

_XML_TAG_RE = re.compile(r"<[^>]+>")
_XML_ENTITIES = {
    "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&#x2010;": "-",
}


def _strip_jats(raw: str | None) -> str | None:
    """Crossref returns abstracts as JATS XML — often wrapped in <jats:p> and
    prefixed with a <jats:title>Abstract</jats:title> heading, with inline
    markup for italics/formulae. Reduce it to plain text."""
    if not raw:
        return None
    text = _XML_TAG_RE.sub(" ", raw)
    for entity, char in _XML_ENTITIES.items():
        text = text.replace(entity, char)
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"^abstract[:.\s]+", "", text, flags=re.IGNORECASE)
    return text or None


def _clean_abstract(text: str | None, max_chars: int) -> str | None:
    if not text:
        return None
    collapsed = re.sub(r"\s+", " ", text).strip()
    if len(collapsed) < 40:  # a few stray words is not a usable abstract
        return None
    if len(collapsed) > max_chars:
        cut = collapsed[:max_chars]
        # Prefer to end on a sentence boundary if there's one reasonably near.
        dot = cut.rfind(". ")
        collapsed = (cut[: dot + 1] if dot > max_chars * 0.6 else cut.rstrip()) + " […]"
    return collapsed


def _fetch_openalex_abstract(session: requests.Session, doi: str) -> str | None:
    try:
        resp = _get_with_retry(
            session, OPENALEX_WORK_BY_DOI_URL.format(doi=doi), params=_openalex_params(), timeout=20
        )
    except requests.RequestException:
        return None
    work = resp.json() or {}
    return _reconstruct_abstract(work.get("abstract_inverted_index"))


def _fetch_crossref_abstract(session: requests.Session, doi: str) -> str | None:
    """Crossref's polite pool honours the same `mailto` param OpenAlex uses."""
    try:
        resp = _get_with_retry(
            session, CROSSREF_WORK_BY_DOI_URL.format(doi=doi), params=_openalex_params(), timeout=20
        )
    except requests.RequestException:
        return None
    message = (resp.json() or {}).get("message") or {}
    return _strip_jats(message.get("abstract"))


def main() -> None:
    # Titles/abstracts carry non-latin-1 characters; on Windows a redirected
    # stdout defaults to cp1252 and `print` would crash on them.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--min-year", type=int, default=None)
    parser.add_argument("--max-chars", type=int, default=2000)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--email", default=settings.openalex_mailto)
    parser.add_argument("--sleep", type=float, default=0.2)
    args = parser.parse_args()

    if args.email and not settings.openalex_mailto:
        # _openalex_params() reads settings, not this arg — mirror it across so
        # the polite-pool `mailto` is actually sent.
        settings.openalex_mailto = args.email.strip()
    if not settings.openalex_mailto:
        print("No --email / settings.openalex_mailto — using the anonymous OpenAlex pool (slower, rate-limited).")

    session = _build_session()

    db = SessionLocal()
    try:
        query = db.query(Publication.id).filter(
            Publication.status == "confirmed",
            Publication.doi.is_not(None),
            (Publication.abstract.is_(None)) | (Publication.abstract == ""),
        )
        if args.min_year:
            query = query.filter(Publication.publication_date.is_not(None))
        query = query.order_by(Publication.publication_date.desc().nulls_last())
        pub_ids = [pid for (pid,) in query.all()]
    finally:
        db.close()

    stats = dict(scanned=0, filled=0, from_openalex=0, from_crossref=0, no_abstract=0, errors=0)
    processed = 0

    for pid in pub_ids:
        if args.limit is not None and processed >= args.limit:
            break

        db = SessionLocal()
        try:
            pub = db.get(Publication, pid)
            if pub is None or (pub.abstract and pub.abstract.strip()):
                continue
            if args.min_year and (not pub.publication_date or pub.publication_date.year < args.min_year):
                continue

            processed += 1
            stats["scanned"] += 1
            doi = _normalize_doi(pub.doi)
            print(f"[{processed}] {pub.title[:80]}  (doi: {doi or '—'})")
            if not doi:
                continue

            raw = _fetch_openalex_abstract(session, doi)
            source = "openalex"
            if not raw:
                raw = _fetch_crossref_abstract(session, doi)
                source = "crossref"
            abstract = _clean_abstract(raw, args.max_chars)
            if not abstract:
                stats["no_abstract"] += 1
                print("      no abstract on OpenAlex or Crossref for this DOI")
                continue

            stats["from_openalex" if source == "openalex" else "from_crossref"] += 1
            if args.dry_run:
                stats["filled"] += 1
                print(f"      would set abstract from {source} ({len(abstract)} chars): {abstract[:160]}…")
                continue

            pub.abstract = abstract
            db.commit()
            stats["filled"] += 1
            print(f"      set abstract from {source} ({len(abstract)} chars)")
        except Exception as exc:  # one bad publication must not abort the run
            db.rollback()
            stats["errors"] += 1
            print(f"      error: {str(exc)[:200]}")
        finally:
            db.close()

        time.sleep(args.sleep)

    print(
        f"\nDone. scanned {stats['scanned']}, filled {stats['filled']} "
        f"(OpenAlex {stats['from_openalex']}, Crossref {stats['from_crossref']}), "
        f"no abstract anywhere {stats['no_abstract']}, errors {stats['errors']}."
    )


if __name__ == "__main__":
    main()
