import uuid
from datetime import date, datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

FieldType = Literal["text", "textarea", "email", "phone", "number", "date", "select", "radio", "checkbox", "file"]


def deadline_has_passed(deadline: date | None) -> bool:
    """True once an opportunity's application deadline is strictly in the past.
    "Dépassée" means the deadline day itself still counts as open — an
    opportunity with deadline == today keeps accepting applications until
    tomorrow (UTC, to match the DB's CURRENT_DATE in the nightly job)."""
    return deadline is not None and deadline < datetime.now(timezone.utc).date()


class OpportunityFormFieldDef(BaseModel):
    id: str
    label: str
    type: FieldType
    required: bool = False
    # Choices for select/radio/checkbox — ignored for other types.
    options: list[str] = []
    # applicant_name / applicant_email — always present, not removable in
    # the Lab Head's form builder UI (every application needs a way to
    # identify who submitted it).
    fixed: bool = False


def _default_application_form() -> list[OpportunityFormFieldDef]:
    return [
        OpportunityFormFieldDef(id="applicant_name", label="Full name", type="text", required=True, fixed=True),
        OpportunityFormFieldDef(id="applicant_email", label="Email", type="email", required=True, fixed=True),
    ]


class OpportunityCreate(BaseModel):
    title: str
    opportunity_type: str
    deadline: date | None = None
    description: str
    open_status: str = "open"
    application_form: list[OpportunityFormFieldDef] = Field(default_factory=_default_application_form)


class OpportunityUpdate(BaseModel):
    title: str | None = None
    opportunity_type: str | None = None
    deadline: date | None = None
    description: str | None = None
    open_status: str | None = None
    application_form: list[OpportunityFormFieldDef] | None = None


class OpportunityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    opportunity_type: str
    deadline: date | None
    description: str
    open_status: str
    application_form: list[OpportunityFormFieldDef]
    status: str
    pending_data: dict | None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def _auto_close_past_deadline(self) -> "OpportunityOut":
        """Report an opportunity as closed the moment its deadline is behind
        us, whatever the stored `open_status`. The nightly job in main.py
        eventually persists the same flip; this makes every read (public
        listing, home, Lab Head dashboard) reflect it without lag."""
        if self.open_status == "open" and deadline_has_passed(self.deadline):
            self.open_status = "closed"
        return self


class OpportunityApplicationAck(BaseModel):
    message: str


class OpportunityApplicationOut(BaseModel):
    id: uuid.UUID
    opportunity_id: uuid.UUID
    # field_id -> value; file-field values are enriched with a fresh
    # {media_id, filename, url} at read time (see routers/opportunities.py).
    answers: dict
    reviewed: bool
    created_at: datetime


class OpportunityApplicationReviewUpdate(BaseModel):
    reviewed: bool
