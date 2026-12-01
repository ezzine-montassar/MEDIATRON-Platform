import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from .schemas_members import MemberBriefOut


class ProjectCreate(BaseModel):
    slug: str | None = None
    code: str | None = None
    category: str | None = None
    funding_program: str | None = None
    title: str
    summary: str | None = None
    description: str | None = None
    project_status: str | None = None
    start_year: int | None = None
    end_year: int | None = None
    coordinator_member_id: uuid.UUID | None = None
    coordinator_name: str | None = None
    budget_share: str | None = None
    funding: str | None = None
    partners: list[str] = []
    axis_id: uuid.UUID | None = None
    tags: list[str] = []
    # Already-uploaded Media id from POST /projects/image or
    # /projects/image-from-url.
    image_media_id: uuid.UUID | None = None


class ProjectUpdate(BaseModel):
    slug: str | None = None
    code: str | None = None
    category: str | None = None
    funding_program: str | None = None
    title: str | None = None
    summary: str | None = None
    description: str | None = None
    project_status: str | None = None
    start_year: int | None = None
    end_year: int | None = None
    coordinator_member_id: uuid.UUID | None = None
    coordinator_name: str | None = None
    budget_share: str | None = None
    funding: str | None = None
    partners: list[str] | None = None
    axis_id: uuid.UUID | None = None
    tags: list[str] | None = None
    image_media_id: uuid.UUID | None = None


class ProjectDeliverableOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    doc_type: str
    url: str
    download_url: str
    original_filename: str
    created_at: datetime


# Lightweight card for a project's "Associated Publications" block — just
# enough to link to the full /publications/{slug} page, which already shows
# authors/venue/PDF in full. Deliberately not the full PublicationOut: that
# schema requires attributes (authors, sources, ...) that only exist when
# hand-built by routers/publications.py's _build_out, and Project's generic
# CRUD/approval endpoints (shared via build_approval_router) return raw ORM
# rows converted automatically — a heavier schema would break those.
class LinkedPublicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str | None
    type: str
    title: str
    publication_date: date | None


class ProjectMembersUpdate(BaseModel):
    member_ids: list[uuid.UUID]


class ProjectPublicationLink(BaseModel):
    publication_id: uuid.UUID


class ProjectImageOut(BaseModel):
    """Response for POST /projects/image and /projects/image-from-url — an
    already-stored cover image, ready to pass as image_media_id on
    ProjectCreate/Update."""

    image_media_id: uuid.UUID
    image_url: str


class ProjectImageFromUrl(BaseModel):
    """Body for POST /projects/image-from-url."""

    url: str


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str | None
    code: str | None
    category: str | None
    funding_program: str | None
    title: str
    summary: str | None
    description: str | None
    project_status: str | None
    start_year: int | None
    end_year: int | None
    coordinator_member_id: uuid.UUID | None
    coordinator_name: str | None
    coordinator: MemberBriefOut | None = None
    budget_share: str | None
    funding: str | None
    partners: list[str]
    deliverables: list[ProjectDeliverableOut] = []
    publications: list[LinkedPublicationOut] = []
    axis_id: uuid.UUID | None
    tags: list[str]
    image_media_id: uuid.UUID | None = None
    image_url: str | None = None
    # Editable via PUT /projects/{id}/members (Head of Lab only) — previously
    # read-only/import-only.
    members: list[MemberBriefOut] = []
    status: str
    pending_data: dict | None
    created_at: datetime
    updated_at: datetime
