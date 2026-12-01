import uuid
from datetime import datetime, timezone

from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select, text, update

from . import chat_log
from .config import settings
from .db import SessionLocal, engine
from .models import Opportunity, User
from .newsletter import run_weekly_digest
from .publication_discovery import scheduler, start_scheduler
from .routers import (
    auth,
    contact,
    members,
    newsletter,
    news,
    opportunities,
    partners,
    projects,
    publication_discovery,
    publications,
    rag,
    research_axes,
)
from .security import hash_password

app = FastAPI(title="MEDIATRON API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(members.router)
app.include_router(projects.router)
app.include_router(publications.router)
app.include_router(publication_discovery.router)
app.include_router(news.router)
app.include_router(opportunities.router)
app.include_router(partners.router)
app.include_router(rag.router)
app.include_router(research_axes.router)
app.include_router(newsletter.router)
app.include_router(contact.router)


def _seed_initial_admin() -> None:
    """Spec Table 1: Admin is "Seeded at deployment" — there is no in-app way
    to create an Admin account (Head of Lab is assigned by Admin from an
    existing self-registered member instead, see members.update_member_role).
    Runs on every startup but only ever inserts once no admin exists."""
    if not settings.initial_admin_email or not settings.initial_admin_password:
        return
    with SessionLocal() as db:
        admin_count = db.execute(select(func.count()).select_from(User).where(User.role == "admin")).scalar_one()
        if admin_count > 0:
            return
        db.add(
            User(
                id=uuid.uuid4(),
                email=settings.initial_admin_email,
                password_hash=hash_password(settings.initial_admin_password),
                role="admin",
            )
        )
        db.commit()


def _prune_chat_log() -> None:
    """Nightly: drop chat_queries rows past their retention window. Cheap
    (a single DELETE), reuses the in-process scheduler already running for
    publication discovery — no separate worker."""
    with SessionLocal() as db:
        chat_log.prune_old(db, settings.chat_query_retention_days)


def _close_expired_opportunities() -> None:
    """Nightly: flip `open_status` to 'closed' for confirmed opportunities
    whose application deadline has passed. Read paths already compute this on
    the fly (see schemas_opportunities.OpportunityOut) — this keeps the stored
    column honest for raw DB reads, exports, and the chatbot index. Reuses the
    same in-process scheduler as the other maintenance jobs."""
    with SessionLocal() as db:
        db.execute(
            update(Opportunity)
            .where(
                Opportunity.status == "confirmed",
                Opportunity.open_status == "open",
                Opportunity.deadline.is_not(None),
                Opportunity.deadline < func.current_date(),
            )
            .values(open_status="closed", updated_at=func.now())
        )
        db.commit()


@app.on_event("startup")
def _on_startup() -> None:
    _seed_initial_admin()
    start_scheduler()
    scheduler.add_job(
        _prune_chat_log,
        IntervalTrigger(hours=24),
        id="chat_log_prune",
        replace_existing=True,
    )
    scheduler.add_job(
        _close_expired_opportunities,
        IntervalTrigger(hours=24),
        id="close_expired_opportunities",
        replace_existing=True,
        next_run_time=datetime.now(timezone.utc),  # also sweep once at startup
    )
    if settings.newsletter_enabled:
        # Weekly digest of new publications/news/projects — reuses the same
        # in-process scheduler as publication discovery (no separate worker).
        scheduler.add_job(
            run_weekly_digest,
            CronTrigger(
                day_of_week=settings.newsletter_digest_cron_day,
                hour=settings.newsletter_digest_cron_hour,
            ),
            id="newsletter_weekly_digest",
            replace_existing=True,
        )


@app.get("/health")
def health() -> dict:
    with engine.connect() as conn:
        table_count = conn.execute(
            text(
                "SELECT count(*) FROM information_schema.tables "
                "WHERE table_schema = 'public'"
            )
        ).scalar_one()
    return {"status": "ok", "tables": table_count}
