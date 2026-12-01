import uuid
from datetime import datetime

from pydantic import BaseModel


class PublicationDiscoveryErrorOut(BaseModel):
    member_id: str | None
    message: str


class PublicationDiscoveryLogEntryOut(BaseModel):
    """One entry in a run's live activity feed. `kind` discriminates how the
    Lab Head panel renders the row:

    - ``member``      — an author lookup on an external site. The original
      (and only) shape before this feed was typed, so it's also the default
      for pre-existing rows that carry no ``kind``.
    - ``publication`` — a new pending publication the run just created.
    - ``phase``       — a milestone divider ("Comparing 512 candidates…").
    """

    kind: str = "member"
    ts: datetime | None = None

    # kind == "member"
    member: str | None = None
    member_id: str | None = None
    source: str | None = None
    confidence: str | None = None
    found: int | None = None
    note: str | None = None

    # kind == "publication"
    title: str | None = None
    doi: str | None = None
    url: str | None = None
    pub_type: str | None = None
    year: int | None = None
    members: list[str] = []
    matched_by: str | None = None
    crossref_verified: bool | None = None

    # kind == "phase"
    message: str | None = None


class PublicationDiscoveryRunOut(BaseModel):
    id: uuid.UUID
    status: str
    triggered_by: uuid.UUID | None
    started_at: datetime
    finished_at: datetime | None
    members_scanned: int
    members_total: int
    candidates_found: int
    publications_created: int
    duplicates_skipped: int
    errors: list[PublicationDiscoveryErrorOut]
    current_step: str | None
    log: list[PublicationDiscoveryLogEntryOut]

    model_config = {"from_attributes": True}


class PublicationDiscoveryScheduleOut(BaseModel):
    """Feeds the Lab Head panel's "next automatic run" countdown — the
    APScheduler next-run time plus what it takes to draw an elapsed bar."""

    next_run_at: datetime | None
    interval_months: int
    last_completed_at: datetime | None
    is_running: bool
