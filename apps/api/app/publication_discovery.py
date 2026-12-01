"""Automated publication discovery — free, no-key bibliographic APIs.

Queries OpenAlex (https://openalex.org, CC0, no API key, generous rate
limits) for each active member's works, matched primarily by ORCID
(`Member.orcid`) and, as a fallback for members without one, by an
author-name search scoped to their institution. Crossref is used as a
best-effort secondary provenance source once a DOI is known, since it's the
DOI registration agency for the vast majority of academic publishers.

Deliberately does NOT scrape Google Scholar or ResearchGate: both prohibit
automated scraping in their terms of service and aggressively block bots,
which would make a scraper fragile and require paid workarounds (proxies,
captcha solving) — contrary to the "must stay free" requirement. OpenAlex
indexes essentially the same corpus through an API built for this exact use
case.

Every discovered publication is created as `status='pending_add'` with
`initiated_role='system'` — it goes through the exact same Lab Head review
queue as a member's manual submission (see routers/publications.py and
lib/pendingApprovals.ts on the frontend). Nothing is ever published without
human approval, and an already-known publication (matched by DOI, or by
normalized title+year when no DOI is available) is never duplicated or
overwritten — at most a missing `publication_sources` provenance row is
added to it.

Entry points used by routers/publication_discovery.py (manual trigger) and
the APScheduler job in main.py (6-month auto cron):
- `create_pending_run(db, triggered_by_user_id)` — creates the run row,
  returns None if one is already in progress.
- `execute_discovery_run(run_id)` — does the actual work; opens its own DB
  session since it's meant to run on a background thread.
- `run_discovery_now(triggered_by_user_id)` — convenience wrapper combining
  both, for callers that are already off the request thread (the scheduler).
"""
import re
import time
import uuid
from datetime import date, datetime, timedelta, timezone

import requests
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.date import DateTrigger
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import SessionLocal
from .models import Member, Publication, PublicationAuthor, PublicationDiscoveryRun, PublicationSource
from .routers.publications import _create_detail_row  # reuse the existing type-specific detail-row builder

OPENALEX_WORKS_URL = "https://api.openalex.org/works"
OPENALEX_AUTHORS_URL = "https://api.openalex.org/authors"
CROSSREF_WORKS_URL = "https://api.crossref.org/works"

_OPENALEX_TYPE_MAP = {
    "article": "journal",
    "review": "journal",
    "proceedings-article": "conference",
    "book-chapter": "book_chapter",
    "book": "book_chapter",
    "monograph": "book_chapter",
    "preprint": "preprint",
}


def _map_type(openalex_type: str | None) -> str:
    return _OPENALEX_TYPE_MAP.get(openalex_type or "", "journal")


def _normalize_orcid(value: str | None) -> str | None:
    if not value:
        return None
    match = re.search(r"(\d{4}-\d{4}-\d{4}-\d{3}[\dXx])", value)
    return match.group(1).upper() if match else None


def _normalize_doi(raw: str | None) -> str | None:
    if not raw:
        return None
    value = raw.strip().lower()
    for prefix in ("https://doi.org/", "http://doi.org/", "http://dx.doi.org/", "https://dx.doi.org/", "doi:"):
        if value.startswith(prefix):
            value = value[len(prefix):]
            break
    return value or None


def _normalize_title(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def _short_id(value: str | None) -> str | None:
    """OpenAlex ids are full URLs (https://openalex.org/A123...); filters and
    our own dedup keys use the short trailing id."""
    if not value:
        return None
    return value.rsplit("/", 1)[-1]


def _parse_date(raw: dict) -> date | None:
    raw_date = raw.get("publication_date")
    if raw_date:
        try:
            return date.fromisoformat(raw_date)
        except ValueError:
            pass
    year = raw.get("publication_year")
    if year:
        return date(int(year), 1, 1)
    return None


def _reconstruct_abstract(inverted_index: dict[str, list[int]] | None) -> str | None:
    """OpenAlex stores abstracts as {word: [positions]} (to sidestep publisher
    copyright on full-text reproduction) — rebuild the plain-text sentence
    from it."""
    if not inverted_index:
        return None
    positions: dict[int, str] = {}
    for word, idxs in inverted_index.items():
        for i in idxs:
            positions[i] = word
    if not positions:
        return None
    return " ".join(positions[i] for i in sorted(positions))


def _build_session() -> requests.Session:
    session = requests.Session()
    contact = f" (mailto:{settings.openalex_mailto})" if settings.openalex_mailto else ""
    session.headers["User-Agent"] = f"MEDIATRON-lab-publication-discovery/1.0{contact}"
    return session


def _openalex_params(**extra: str | int) -> dict:
    params: dict = dict(extra)
    if settings.openalex_mailto:
        params["mailto"] = settings.openalex_mailto
    return params


def _get_with_retry(session: requests.Session, url: str, *, params: dict, timeout: int, max_retries: int = 4) -> requests.Response:
    """OpenAlex (and Crossref) rate-limit anonymous callers fairly
    aggressively — a scan across the whole roster can trip a transient 429.
    Without a
    retry, one throttled request fails that member outright and, worse,
    tends to cascade (the next request is throttled too), which is exactly
    what happened during development. Respects `Retry-After` when the server
    sends one; otherwise backs off 2s/4s/8s/16s."""
    for attempt in range(max_retries + 1):
        resp = session.get(url, params=params, timeout=timeout)
        if resp.status_code == 429 and attempt < max_retries:
            wait = resp.headers.get("Retry-After")
            time.sleep(min(float(wait), 30) if wait else 2 * (2**attempt))
            continue
        resp.raise_for_status()
        return resp
    resp.raise_for_status()
    return resp


def _fetch_openalex_works_by_orcid(session: requests.Session, orcid: str) -> list[dict]:
    resp = _get_with_retry(
        session, OPENALEX_WORKS_URL, params=_openalex_params(filter=f"author.orcid:{orcid}", **{"per-page": 200}), timeout=20
    )
    return resp.json().get("results") or []


def _fetch_openalex_works_by_author_id(session: requests.Session, author_short_id: str) -> list[dict]:
    resp = _get_with_retry(
        session,
        OPENALEX_WORKS_URL,
        params=_openalex_params(filter=f"authorships.author.id:{author_short_id}", **{"per-page": 200}),
        timeout=20,
    )
    return resp.json().get("results") or []


# Member.institution is a short label (default "SUP'COM") that usually
# doesn't literally appear inside OpenAlex's institution display names (e.g.
# "École Supérieure des Communications de Tunis") — map known lab labels to
# the name fragments that do actually show up there. Confirmed against live
# OpenAlex data during development: without this, "SUP'COM" never matches
# anything and every member without an ORCID gets skipped by the fallback.
_INSTITUTION_HINT_ALIASES: dict[str, list[str]] = {
    "sup'com": ["sup'com", "supcom", "communications de tunis"],
}


def _institution_hint_matches(hint: str, institution_display_name: str) -> bool:
    name = institution_display_name.lower()
    aliases = _INSTITUTION_HINT_ALIASES.get(hint.strip().lower(), [hint.strip().lower()])
    return any(alias in name for alias in aliases)


def _search_openalex_author(session: requests.Session, first_name: str, last_name: str, institution_hint: str | None) -> str | None:
    """Fallback for members without an ORCID — scoped by institution to avoid
    matching a same-named author elsewhere. Returns None (skip this member)
    if the search is ambiguous, rather than risk a wrong attribution; that's
    an acceptable trade-off since the safety net either way is that nothing
    gets published without Lab Head review."""
    resp = _get_with_retry(
        session,
        OPENALEX_AUTHORS_URL,
        params=_openalex_params(search=f"{first_name} {last_name}", **{"per-page": 5}),
        timeout=15,
    )
    results = resp.json().get("results") or []
    if not results:
        return None
    if institution_hint:
        for author in results:
            institutions = author.get("last_known_institutions") or (
                [author["last_known_institution"]] if author.get("last_known_institution") else []
            )
            if any(_institution_hint_matches(institution_hint, inst.get("display_name") or "") for inst in institutions):
                return _short_id(author.get("id"))
    if len(results) == 1:
        return _short_id(results[0].get("id"))
    return None


def _verify_doi_on_crossref(session: requests.Session, doi: str) -> bool:
    """Best-effort only — Crossref being briefly unavailable must never fail
    the whole run, it just means that one secondary provenance link is
    skipped for this publication."""
    try:
        resp = session.get(f"{CROSSREF_WORKS_URL}/{doi}", timeout=8)
        return resp.status_code == 200
    except requests.RequestException:
        return False


def _create_publication_from_work(
    db: Session,
    raw: dict,
    matched_positions: dict[int, tuple[uuid.UUID, str]],
    triggered_by_user_id: uuid.UUID | None,
) -> Publication:
    openalex_short_id = _short_id(raw.get("id"))
    title = (raw.get("title") or raw.get("display_name") or "Untitled").strip()
    doi = _normalize_doi(raw.get("doi"))
    pub_type = _map_type(raw.get("type"))
    pub_date = _parse_date(raw)
    primary_location = raw.get("primary_location") or {}
    venue_name = ((primary_location.get("source") or {}) or {}).get("display_name")
    landing_url = primary_location.get("landing_page_url") or (f"https://doi.org/{doi}" if doi else raw.get("id"))
    keywords = [c["display_name"] for c in (raw.get("concepts") or [])[:8] if c.get("display_name")]

    pub = Publication(
        type=pub_type,
        title=title,
        doi=doi,
        publication_date=pub_date,
        abstract=_reconstruct_abstract(raw.get("abstract_inverted_index")),
        keywords=keywords,
        citation_count=raw.get("cited_by_count"),
        status="pending_add",
        initiated_by=triggered_by_user_id,
        initiated_role="system",
    )
    db.add(pub)
    db.flush()

    if pub_type == "journal":
        detail_fields = {"journal_name": venue_name}
    elif pub_type == "conference":
        detail_fields = {"conference_name": venue_name}
    elif pub_type == "book_chapter":
        detail_fields = {"publisher": venue_name, "book_year": pub_date.year if pub_date else None}
    else:
        detail_fields = {}
    _create_detail_row(db, pub.id, pub_type, detail_fields)

    for i, authorship in enumerate(raw.get("authorships") or []):
        author = authorship.get("author") or {}
        match = matched_positions.get(i)
        member_id, confidence = match if match else (None, None)
        db.add(PublicationAuthor(
            publication_id=pub.id,
            author_position=i + 1,
            is_internal=member_id is not None,
            member_id=member_id,
            external_name=None if member_id else author.get("display_name"),
            match_confidence=confidence,
        ))

    db.add(PublicationSource(
        publication_id=pub.id,
        source_name="openalex",
        source_url=landing_url or raw.get("id"),
        external_id=openalex_short_id,
    ))
    return pub


def _log(db: Session, run: PublicationDiscoveryRun, step: str | None, entry: dict | None = None) -> None:
    """Records live progress and commits immediately — a run can take a
    couple of minutes, and the Lab Head panel polls this row while it's in
    progress, so each step needs to actually be visible mid-run rather than
    only after the whole job finishes.

    Every appended entry is stamped with an ISO-8601 `ts` and a `kind`
    ("member" | "publication" | "phase") so the panel can render a typed,
    time-ordered activity feed. Pass `step=None` to append an entry without
    disturbing the "what's happening right now" one-liner."""
    if step is not None:
        run.current_step = step
    if entry is not None:
        entry = {"kind": "member", "ts": datetime.now(timezone.utc).isoformat(), **entry}
        run.log = [*run.log, entry]
    db.commit()


def _do_run(db: Session, run: PublicationDiscoveryRun) -> None:
    session = _build_session()
    members = db.execute(select(Member).where(Member.member_status == "active")).scalars().all()
    run.members_total = len(members)
    db.commit()
    member_names = {member.id: f"{member.first_name} {member.last_name}" for member in members}

    # Aggregate by OpenAlex work id across all members *before* writing
    # anything — a paper co-authored by two Mediatron members must become one
    # Publication with both as internal authors, not two duplicate rows.
    works_by_openalex_id: dict[str, dict] = {}

    for position, member in enumerate(members, start=1):
        full_name = f"{member.first_name} {member.last_name}"
        run.members_scanned += 1
        try:
            orcid = _normalize_orcid(member.orcid)
            if orcid:
                _log(db, run, f"Searching OpenAlex by ORCID for {full_name} ({position}/{len(members)})...")
                raw_works = _fetch_openalex_works_by_orcid(session, orcid)
                match_kind, match_value, confidence = "orcid", orcid, "orcid"
            else:
                _log(db, run, f"Looking up {full_name} on OpenAlex — no ORCID on file, matching by name+institution ({position}/{len(members)})...")
                author_short_id = _search_openalex_author(session, member.first_name, member.last_name, member.institution)
                if not author_short_id:
                    _log(
                        db, run, f"Searched {full_name} ({position}/{len(members)})",
                        {"member": full_name, "member_id": str(member.id), "source": "openalex.org",
                         "confidence": None, "found": 0, "note": "no confident author match — skipped"},
                    )
                    continue
                raw_works = _fetch_openalex_works_by_author_id(session, author_short_id)
                match_kind, match_value, confidence = "openalex_id", author_short_id, "name"

            for raw in raw_works:
                openalex_id = raw.get("id")
                if not openalex_id:
                    continue
                entry = works_by_openalex_id.setdefault(openalex_id, {"raw": raw, "matched_positions": {}})
                for idx, authorship in enumerate(raw.get("authorships") or []):
                    author = authorship.get("author") or {}
                    is_match = (
                        (match_kind == "orcid" and _normalize_orcid(author.get("orcid")) == match_value)
                        or (match_kind == "openalex_id" and _short_id(author.get("id")) == match_value)
                    )
                    if is_match:
                        entry["matched_positions"][idx] = (member.id, confidence)

            _log(
                db, run, f"Searched {full_name} ({position}/{len(members)})",
                {"member": full_name, "member_id": str(member.id), "source": "openalex.org",
                 "confidence": confidence, "found": len(raw_works), "note": None},
            )
        except Exception as exc:
            run.errors = [*run.errors, {"member_id": str(member.id), "message": str(exc)[:500]}]
            db.commit()

    _log(
        db, run,
        f"Comparing {len(works_by_openalex_id)} candidate publications against the existing database...",
        {"kind": "phase", "message": f"Comparing {len(works_by_openalex_id)} candidate publications against the existing database"},
    )

    existing_rows = db.execute(select(Publication.id, Publication.doi, Publication.title, Publication.publication_date)).all()
    existing_by_doi: dict[str, uuid.UUID] = {}
    existing_by_title_year: dict[tuple[str, int | None], uuid.UUID] = {}
    for pid, doi, title, pub_date in existing_rows:
        if doi:
            existing_by_doi[doi.strip().lower()] = pid
        existing_by_title_year[(_normalize_title(title), pub_date.year if pub_date else None)] = pid

    existing_sources = {
        (name, ext_id)
        for name, ext_id in db.execute(select(PublicationSource.source_name, PublicationSource.external_id)).all()
    }

    for entry in works_by_openalex_id.values():
        raw = entry["raw"]
        openalex_short_id = _short_id(raw.get("id"))
        if ("openalex", openalex_short_id) in existing_sources:
            run.duplicates_skipped += 1  # already imported by an earlier run
            continue

        run.candidates_found += 1
        title = (raw.get("title") or raw.get("display_name") or "Untitled").strip()
        doi = _normalize_doi(raw.get("doi"))
        pub_date = _parse_date(raw)
        title_key = (_normalize_title(title), pub_date.year if pub_date else None)

        existing_pub_id = existing_by_doi.get(doi) if doi else existing_by_title_year.get(title_key)
        if existing_pub_id is not None:
            run.duplicates_skipped += 1
            primary_location = raw.get("primary_location") or {}
            landing_url = primary_location.get("landing_page_url") or (f"https://doi.org/{doi}" if doi else raw.get("id"))
            db.add(PublicationSource(
                publication_id=existing_pub_id, source_name="openalex", source_url=landing_url, external_id=openalex_short_id,
            ))
            existing_sources.add(("openalex", openalex_short_id))
            continue

        pub = _create_publication_from_work(db, raw, entry["matched_positions"], run.triggered_by)
        run.publications_created += 1
        existing_sources.add(("openalex", openalex_short_id))
        if doi:
            existing_by_doi[doi] = pub.id
        else:
            existing_by_title_year[title_key] = pub.id

        crossref_verified = False
        if doi and ("crossref", doi) not in existing_sources and _verify_doi_on_crossref(session, doi):
            db.add(PublicationSource(
                publication_id=pub.id, source_name="crossref", source_url=f"https://doi.org/{doi}", external_id=doi,
            ))
            existing_sources.add(("crossref", doi))
            crossref_verified = True

        # One feed entry per newly-created pending publication, so the Lab
        # Head sees exactly what the run added (and can open the source to
        # verify it) rather than only a final count.
        matched_confidences = {conf for _mid, conf in entry["matched_positions"].values()}
        primary_location = raw.get("primary_location") or {}
        landing_url = primary_location.get("landing_page_url") or (f"https://doi.org/{doi}" if doi else raw.get("id"))
        _log(db, run, f"Adding new pending publications — {run.publications_created} so far...", {
            "kind": "publication",
            "title": title,
            "doi": doi,
            "url": landing_url,
            "pub_type": _map_type(raw.get("type")),
            "year": pub_date.year if pub_date else None,
            "members": sorted({member_names.get(mid) for mid, _conf in entry["matched_positions"].values() if member_names.get(mid)}),
            "matched_by": "orcid" if "orcid" in matched_confidences else ("name" if "name" in matched_confidences else None),
            "crossref_verified": crossref_verified,
        })

    _log(db, run, None, {
        "kind": "phase",
        "message": (
            f"Done — {run.publications_created} new pending publication"
            f"{'' if run.publications_created == 1 else 's'}, {run.duplicates_skipped} already known"
        ),
    })
    run.current_step = None
    db.commit()


def create_pending_run(db: Session, triggered_by_user_id: uuid.UUID | None) -> PublicationDiscoveryRun | None:
    """Returns None (and creates nothing) if a run is already in progress —
    callers turn that into a 409 (manual trigger) or a silent skip (cron)."""
    running = db.execute(select(PublicationDiscoveryRun).where(PublicationDiscoveryRun.status == "running")).scalar_one_or_none()
    if running is not None:
        return None
    run = PublicationDiscoveryRun(status="running", triggered_by=triggered_by_user_id)
    db.add(run)
    db.commit()
    db.refresh(run)
    return run


def execute_discovery_run(run_id: uuid.UUID) -> None:
    """Does the actual work for one run. Opens its own session — meant to be
    called on a background thread, after the run row already exists."""
    db = SessionLocal()
    try:
        run = db.get(PublicationDiscoveryRun, run_id)
        if run is None:
            return
        try:
            _do_run(db, run)
            run.status = "completed"
        except Exception as exc:
            db.rollback()
            run = db.get(PublicationDiscoveryRun, run_id)
            run.status = "failed"
            run.errors = [*run.errors, {"member_id": None, "message": str(exc)[:500]}]
        finally:
            run.finished_at = datetime.now(timezone.utc)
            db.commit()
    finally:
        db.close()


def run_discovery_now(triggered_by_user_id: uuid.UUID | None = None) -> uuid.UUID | None:
    """Synchronous entry point for the APScheduler job below, which already
    executes off the main thread — no extra threading needed here."""
    db = SessionLocal()
    try:
        run = create_pending_run(db, triggered_by_user_id)
    finally:
        db.close()
    if run is None:
        return None
    execute_discovery_run(run.id)
    return run.id


# --- In-process scheduler (no separate worker/cron container — see plan) ---
# A single BackgroundScheduler running inside the FastAPI process is enough
# for a twice-a-year batch job; adding Celery/Redis for this would be pure
# infra cost for no real benefit at this frequency.

scheduler = BackgroundScheduler()
_SCHEDULER_JOB_ID = "publication_discovery"


def _months_from(base: datetime, months: int) -> datetime:
    month_index = base.month - 1 + months
    year = base.year + month_index // 12
    month = month_index % 12 + 1
    day = min(base.day, 28)  # side-steps end-of-month overflow (e.g. Jan 31 + 6mo)
    return base.replace(year=year, month=month, day=day)


def _run_and_reschedule() -> None:
    run_discovery_now(triggered_by_user_id=None)
    reschedule_next_run()


def reschedule_next_run() -> None:
    """(Re)schedules the next automatic run, `publication_discovery_interval_months`
    after the most recently *completed* run (manual or automatic) — or that
    many months from now if there's no completed run yet. Called on startup
    and after every run finishes (see main.py and routers/publication_discovery.py),
    so the cadence survives process restarts without needing a persistent
    APScheduler job store."""
    db = SessionLocal()
    try:
        last = db.execute(
            select(PublicationDiscoveryRun)
            .where(PublicationDiscoveryRun.status == "completed")
            .order_by(PublicationDiscoveryRun.finished_at.desc())
            .limit(1)
        ).scalar_one_or_none()
    finally:
        db.close()

    base = last.finished_at if last and last.finished_at else datetime.now(timezone.utc)
    next_run = _months_from(base, settings.publication_discovery_interval_months)
    if next_run <= datetime.now(timezone.utc):
        next_run = datetime.now(timezone.utc) + timedelta(minutes=1)

    scheduler.add_job(_run_and_reschedule, DateTrigger(run_date=next_run), id=_SCHEDULER_JOB_ID, replace_existing=True)


def start_scheduler() -> None:
    reschedule_next_run()
    if not scheduler.running:
        scheduler.start()


def get_next_run_time() -> datetime | None:
    """Wall-clock time the next *automatic* run is due, read straight from
    the in-process APScheduler job — exposed to the Lab Head panel so it can
    show a live countdown. None if the job somehow isn't scheduled."""
    job = scheduler.get_job(_SCHEDULER_JOB_ID)
    return job.next_run_time if job else None
