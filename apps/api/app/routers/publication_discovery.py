import threading
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..deps import get_db, require_role
from ..models import PublicationDiscoveryRun, User
from ..publication_discovery import (
    create_pending_run,
    execute_discovery_run,
    get_next_run_time,
    reschedule_next_run,
)
from ..schemas_publication_discovery import PublicationDiscoveryRunOut, PublicationDiscoveryScheduleOut

router = APIRouter(prefix="/publications/discovery", tags=["publication-discovery"])


@router.get("/runs", response_model=list[PublicationDiscoveryRunOut])
def list_discovery_runs(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
) -> list[PublicationDiscoveryRun]:
    return db.execute(
        select(PublicationDiscoveryRun).order_by(PublicationDiscoveryRun.started_at.desc()).limit(limit)
    ).scalars().all()


@router.get("/schedule", response_model=PublicationDiscoveryScheduleOut)
def get_discovery_schedule(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
) -> PublicationDiscoveryScheduleOut:
    """When the next automatic run is due (for the panel's countdown), the
    configured cadence, and the last completed run's finish time so the
    panel can draw how far through the interval we are."""
    last_completed_at = db.execute(
        select(PublicationDiscoveryRun.finished_at)
        .where(PublicationDiscoveryRun.status == "completed")
        .order_by(PublicationDiscoveryRun.finished_at.desc())
        .limit(1)
    ).scalar_one_or_none()
    is_running = db.execute(
        select(PublicationDiscoveryRun.id).where(PublicationDiscoveryRun.status == "running").limit(1)
    ).scalar_one_or_none() is not None
    return PublicationDiscoveryScheduleOut(
        next_run_at=get_next_run_time(),
        interval_months=settings.publication_discovery_interval_months,
        last_completed_at=last_completed_at,
        is_running=is_running,
    )


@router.post("/run", response_model=PublicationDiscoveryRunOut, status_code=status.HTTP_202_ACCEPTED)
def trigger_discovery_run(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
) -> PublicationDiscoveryRun:
    run = create_pending_run(db, current_user.id)
    if run is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "A discovery run is already in progress.")

    def _run_then_reschedule() -> None:
        execute_discovery_run(run.id)
        # Push the next automatic run 6 months out from *this* run, so a
        # manual trigger doesn't leave an auto-run scheduled right behind it.
        reschedule_next_run()

    # Runs OpenAlex/Crossref HTTP calls, so it's kept off the request thread —
    # the endpoint returns as soon as the run row exists (202 Accepted), and
    # the Lab Head UI polls GET /publications/discovery/runs for progress.
    threading.Thread(target=_run_then_reschedule, daemon=True).start()
    return run


@router.delete("/runs/{run_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_discovery_run(
    run_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
) -> None:
    """Let the Lab Head clear a past run from the history list. Only finished
    runs (completed/failed) can be removed — a run that's still in progress
    owns a background thread that keeps committing to this row. Deleting a run
    drops only its log and stats; any publications it already created stay in
    the Pending Approvals queue (they carry no foreign key back to the run)."""
    run = db.get(PublicationDiscoveryRun, run_id)
    if run is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Discovery run not found.")
    if run.status == "running":
        raise HTTPException(status.HTTP_409_CONFLICT, "A run that is still in progress cannot be deleted.")
    db.delete(run)
    db.commit()
