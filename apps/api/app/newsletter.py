"""Weekly newsletter digest — collects everything the lab has published since
each subscriber last heard from us and emails it out.

Wired to the in-process APScheduler in app/main.py (a CronTrigger on
settings.newsletter_digest_cron_day/_hour) — same "one BackgroundScheduler
inside the FastAPI process, no separate worker" approach as
app/publication_discovery.py. scripts/send_newsletter_digest.py is the manual
trigger.

"New since" = confirmed rows whose `reviewed_at` (when the Lab Head approved
it / a direct writer created it — see app/approval_workflow.py) is after the
subscriber's `last_sent_at`, bounded below by
settings.newsletter_digest_max_lookback_days so a long outage or a bulk
import can't produce a giant catch-up email. `COALESCE(reviewed_at,
created_at)` covers seed/import rows that never went through the workflow.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .db import SessionLocal
from .email import send_newsletter_digest_email
from .email_templates import DigestItem
from .models import News, NewsletterSubscriber, Project, Publication

_FRONTEND = settings.frontend_base_url.rstrip("/")

# A single digest never carries more than this many of any one kind — a large
# approval batch (or a bulk import landing inside the lookback window) should
# still produce a readable email, not a wall of 200 links. The footer always
# points at the site for the full picture.
_MAX_PER_KIND = 15


def _confirmed_at(model: type) -> object:
    return func.coalesce(model.reviewed_at, model.created_at)


def _unsubscribe_url(token: str) -> str:
    return f"{_FRONTEND}/newsletter/unsubscribe?token={token}"


def collect_new_items(db: Session, since: datetime, limit_per_kind: int = _MAX_PER_KIND) -> list[DigestItem]:
    """Publications / news / projects confirmed after `since` (and within the
    lookback cap), newest first, at most `limit_per_kind` of each."""
    now = datetime.now(timezone.utc)
    floor = now - timedelta(days=settings.newsletter_digest_max_lookback_days)
    cutoff = max(since, floor)

    items: list[tuple[datetime, DigestItem]] = []

    pubs = db.execute(
        select(Publication)
        .where(Publication.status == "confirmed", _confirmed_at(Publication) > cutoff)
        .order_by(_confirmed_at(Publication).desc())
        .limit(limit_per_kind)
    ).scalars()
    for pub in pubs:
        ts = pub.reviewed_at or pub.created_at
        date_str = pub.publication_date.strftime("%b %Y") if pub.publication_date else None
        items.append((ts, DigestItem("publication", pub.title, f"{_FRONTEND}/publications/{pub.slug or pub.id}", date_str)))

    news_rows = db.execute(
        select(News)
        .where(News.status == "confirmed", _confirmed_at(News) > cutoff)
        .order_by(_confirmed_at(News).desc())
        .limit(limit_per_kind)
    ).scalars()
    for item in news_rows:
        ts = item.reviewed_at or item.created_at
        date_str = item.news_date.strftime("%d %b %Y") if item.news_date else None
        items.append((ts, DigestItem("news", item.title, f"{_FRONTEND}/news/{item.slug or item.id}", date_str)))

    projects = db.execute(
        select(Project)
        .where(Project.status == "confirmed", _confirmed_at(Project) > cutoff)
        .order_by(_confirmed_at(Project).desc())
        .limit(limit_per_kind)
    ).scalars()
    for project in projects:
        ts = project.reviewed_at or project.created_at
        date_str = str(project.start_year) if project.start_year else None
        items.append((ts, DigestItem("project", project.title, f"{_FRONTEND}/projects/{project.slug or project.id}", date_str)))

    items.sort(key=lambda pair: pair[0], reverse=True)
    return [item for _ts, item in items]


def send_pending_digests() -> dict:
    """One pass over every subscriber. A subscriber with nothing new is
    skipped (and their `last_sent_at` left untouched). A send failure for one
    address is logged and does not abort the batch."""
    db = SessionLocal()
    sent = 0
    skipped = 0
    failed = 0
    subscribers: list[NewsletterSubscriber] = []
    try:
        subscribers = list(db.execute(select(NewsletterSubscriber)).scalars())
        for sub in subscribers:
            items = collect_new_items(db, sub.last_sent_at)
            if not items:
                skipped += 1
                continue
            try:
                send_newsletter_digest_email(
                    sub.email, items, _unsubscribe_url(sub.unsubscribe_token), home_url=_FRONTEND
                )
            except Exception as exc:  # noqa: BLE001 — one bad address must not stop the run
                failed += 1
                print(f"[newsletter] digest to {sub.email} failed: {exc}")
                continue
            sub.last_sent_at = datetime.now(timezone.utc)
            db.commit()
            sent += 1
    finally:
        db.close()
    result = {"subscribers": len(subscribers), "sent": sent, "skipped": skipped, "failed": failed}
    print(f"[newsletter] digest run: {result}")
    return result


def run_weekly_digest() -> None:
    """Entry point for the APScheduler job in app/main.py."""
    if not settings.newsletter_enabled:
        return
    send_pending_digests()
