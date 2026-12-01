import re
import unicodedata
import uuid
from datetime import date, datetime

from sqlalchemy import ARRAY, BigInteger, CheckConstraint, Column, Date, DateTime, Float, ForeignKey, Integer, SmallInteger, Table, Text, UniqueConstraint, event, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from pgvector.sqlalchemy import Vector


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(Text, nullable=False, default="member")
    is_active: Mapped[bool] = mapped_column(default=True)
    first_name: Mapped[str | None] = mapped_column(Text)
    last_name: Mapped[str | None] = mapped_column(Text)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (CheckConstraint("role IN ('member','admin','lab_head')"),)


class Media(Base):
    """Files stored in MinIO (S3-compatible) — see app/storage.py. Referenced
    by `Publication.file_media_id` / `Publication.cover_image_media_id`.
    `page_count` is PDF-specific (null for images); kept here rather than on
    Publication so it stays reusable if other entities attach PDFs later."""

    __tablename__ = "media"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    bucket: Mapped[str] = mapped_column(Text, nullable=False)
    object_key: Mapped[str] = mapped_column(Text, nullable=False)
    original_filename: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str] = mapped_column(Text, nullable=False)
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    page_count: Mapped[int | None] = mapped_column(Integer)
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (UniqueConstraint("bucket", "object_key"),)


class ResearchAxis(Base):
    __tablename__ = "research_axes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    short_title: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    keywords: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    accent: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))


class Member(Base):
    __tablename__ = "members"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True)

    first_name: Mapped[str] = mapped_column(Text, nullable=False)
    last_name: Mapped[str] = mapped_column(Text, nullable=False)
    slug: Mapped[str | None] = mapped_column(Text, unique=True)
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    national_id: Mapped[str | None] = mapped_column(Text)
    passport_number: Mapped[str | None] = mapped_column(Text)
    nationality: Mapped[str | None] = mapped_column(Text)
    birth_date: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)

    grade: Mapped[str | None] = mapped_column(Text)
    # Academic role per the members-page spec (Table 4/6/7) — one of the 5
    # roles the site's directory groups/sorts/filters by. Distinct from
    # `grade`, which keeps the exact human-facing title text (often in
    # French, e.g. "Maitre-assistant") for display; `category` is the
    # normalized bucket derived from it. Null for members the spec's role
    # list doesn't cover (engineers, technical/admin staff) — they still
    # appear in the directory, just without a role badge or a slot in the
    # role-hierarchy sort.
    category: Mapped[str | None] = mapped_column(Text)
    institution: Mapped[str | None] = mapped_column(Text, server_default=text("'SUP''COM'"))
    specialty: Mapped[str | None] = mapped_column(Text)
    diploma: Mapped[str | None] = mapped_column(Text)
    diploma_date: Mapped[date | None] = mapped_column(Date)
    joined_year: Mapped[int | None] = mapped_column(Integer)
    # Visibility/placement status (Table 6) — 'active' shows by default in the
    # directory, 'alumni' is a former member who left the lab (filterable but
    # not in a dedicated section), 'in_memoriam' is a deceased member shown in
    # the permanent bottom section with `death_date` instead of title/email.
    member_status: Mapped[str] = mapped_column(Text, nullable=False, server_default="active")
    death_date: Mapped[date | None] = mapped_column(Date)

    title: Mapped[str | None] = mapped_column(Text)
    bio: Mapped[str | None] = mapped_column(Text)
    research_interests: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    photo_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))
    # Facebook-style non-destructive reposition of the uploaded photo: the
    # original bytes are never touched, these just drive how it's framed in
    # the (always square) avatar. x/y are the focal point as a percentage
    # (object-position semantics); zoom scales about that point. Defaults
    # 50/50/1 reproduce a plain object-fit: cover, so photos uploaded before
    # this existed are unaffected. Applied identically by InitialsAvatar on
    # every display site so the editor preview is WYSIWYG.
    photo_position_x: Mapped[float] = mapped_column(Float, nullable=False, server_default="50")
    photo_position_y: Mapped[float] = mapped_column(Float, nullable=False, server_default="50")
    photo_zoom: Mapped[float] = mapped_column(Float, nullable=False, server_default="1")
    google_scholar_url: Mapped[str | None] = mapped_column(Text)
    linkedin_url: Mapped[str | None] = mapped_column(Text)
    orcid: Mapped[str | None] = mapped_column(Text)
    # Free-form {platform: url} map (facebook, instagram, x, github, ...) for
    # the "add any social/networking platform" picker on the member's own
    # profile editor — member-editable directly, no approval workflow.
    social_links: Mapped[dict[str, str]] = mapped_column(JSONB, nullable=False, server_default=text("'{}'"))
    scopus_author_id: Mapped[str | None] = mapped_column(Text)
    scopus_document_count: Mapped[int | None] = mapped_column(Integer)

    # PhD thesis info — only meaningful when category == 'phd'. Shown on the
    # public member profile page in place of the generic bio/title block.
    # Merged onto Member (from the former standalone `theses`/`phd_profiles`
    # tables) because the spec models this as part of the member's own
    # profile, not a separately managed admin section.
    thesis_title: Mapped[str | None] = mapped_column(Text)
    thesis_director_name: Mapped[str | None] = mapped_column(Text)
    thesis_co_director_name: Mapped[str | None] = mapped_column(Text)
    thesis_first_enrollment_year: Mapped[int | None] = mapped_column(Integer)
    thesis_is_cotutelle: Mapped[bool] = mapped_column(default=False)
    thesis_defense_date: Mapped[date | None] = mapped_column(Date)

    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="confirmed")
    pending_data: Mapped[dict | None] = mapped_column(JSONB)
    initiated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    initiated_role: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("gender IN ('Female','Male')"),
        CheckConstraint("category IN ('professor','associate_professor','assistant_professor','doctor','phd_student')"),
        CheckConstraint("member_status IN ('active','alumni','in_memoriam')"),
        CheckConstraint("status IN ('confirmed','pending_add','pending_update','pending_delete')"),
        CheckConstraint("initiated_role IN ('admin','lab_head')"),
    )

    # lazy="joined" so listing many members (GET /members) doesn't N+1 —
    # photo comes along in the same LEFT JOIN query instead of one lazy
    # SELECT per member.
    photo: Mapped["Media | None"] = relationship(foreign_keys=[photo_media_id], viewonly=True, lazy="joined")
    # Not viewonly, unlike project_members/news_members below — the Lab Head
    # assigns these directly (PUT /members/{id}/axes), so SQLAlchemy needs to
    # be able to write the association, not just read it.
    research_axes: Mapped[list["ResearchAxis"]] = relationship(
        secondary="member_research_axes", lazy="selectin", order_by="ResearchAxis.title"
    )

    @property
    def axis_ids(self) -> list[uuid.UUID]:
        return [axis.id for axis in self.research_axes]

    @property
    def photo_url(self) -> str | None:
        """Presigned MinIO URL for the member's photo, computed on read —
        see app/storage.py. Signing is local HMAC work, not a network call,
        so doing it here during response serialization is cheap."""
        if not self.photo:
            return None
        from . import storage

        return storage.presigned_get_url(self.photo.object_key)


def slugify(value: str) -> str:
    """Mirrors apps/web/lib/utils.ts's slugify() and scripts/seed_members.py's
    copy of it, so member detail page URLs are generated consistently
    everywhere a slug gets set."""
    value = value.lower()
    value = unicodedata.normalize("NFD", value)
    value = "".join(c for c in value if unicodedata.category(c) != "Mn")
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


@event.listens_for(Member, "before_insert")
def _assign_member_slug(mapper, connection, target: Member) -> None:
    """Auto-fill members.slug from the name if the creator didn't set one —
    MemberCreate has no slug field, so this is the only place new members
    (added via the admin/lab_head "add member" flow) get one. Without it the
    public /members/{slug} page has nothing to look the member up by."""
    if target.slug:
        return
    base = slugify(f"{target.first_name} {target.last_name}") or "member"
    slug = base
    suffix = 2
    while connection.execute(text("SELECT 1 FROM members WHERE slug = :slug"), {"slug": slug}).first():
        slug = f"{base}-{suffix}"
        suffix += 1
    target.slug = slug


class OtpCode(Base):
    __tablename__ = "otp_codes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    purpose: Mapped[str] = mapped_column(Text, nullable=False)
    code_hash: Mapped[str] = mapped_column(Text, nullable=False)
    attempts: Mapped[int] = mapped_column(SmallInteger, default=0)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (CheckConstraint("purpose IN ('registration','login')"),)


class EmailVerificationToken(Base):
    """Registration verification link (spec: emailed link, valid 24h) — see
    POST /auth/register/start and /auth/register/complete. Distinct from
    OtpCode: OtpCode is a short numeric code re-entered by hand (still used
    for login's 2FA step, unaffected by this), this is an opaque token
    embedded in a clickable URL."""

    __tablename__ = "email_verification_tokens"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    member_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("members.id"), nullable=False)
    token_hash: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))


# Association tables (no extra columns of their own) backing the read-only
# `members` relationships below — populated by scripts/import_scopus_export.py,
# not through the admin CRUD forms yet.
project_members_table = Table(
    "project_members",
    Base.metadata,
    Column("project_id", UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("member_id", UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), primary_key=True),
)

# Backs Project.publications — a project's "Associated Publications" block,
# linked manually (by the Head of Lab from the project side, or by a member
# from their own publication) rather than imported. `linked_by_member_id` is
# null for a lab_head-created link; for a member-created link it records who,
# so DELETE /projects/{id}/publications/{id} can restrict a member to
# removing only the links they personally added.
project_publications_table = Table(
    "project_publications",
    Base.metadata,
    Column("project_id", UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("publication_id", UUID(as_uuid=True), ForeignKey("publications.id", ondelete="CASCADE"), primary_key=True),
    Column("linked_by_member_id", UUID(as_uuid=True), ForeignKey("members.id")),
    Column("created_at", DateTime(timezone=True), server_default=text("now()")),
)

news_members_table = Table(
    "news_members",
    Base.metadata,
    Column("news_id", UUID(as_uuid=True), ForeignKey("news.id", ondelete="CASCADE"), primary_key=True),
    Column("member_id", UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), primary_key=True),
)

# Backs Member.research_axes above — unlike the two tables just above, this
# one *is* written through the app (PUT /members/{id}/axes), not just by an
# import script.
member_research_axes_table = Table(
    "member_research_axes",
    Base.metadata,
    Column("member_id", UUID(as_uuid=True), ForeignKey("members.id", ondelete="CASCADE"), primary_key=True),
    Column("axis_id", UUID(as_uuid=True), ForeignKey("research_axes.id", ondelete="CASCADE"), primary_key=True),
)


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str | None] = mapped_column(Text, unique=True)
    code: Mapped[str | None] = mapped_column(Text, unique=True)
    category: Mapped[str | None] = mapped_column(Text)
    funding_program: Mapped[str | None] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    project_status: Mapped[str | None] = mapped_column(Text)
    start_year: Mapped[int | None] = mapped_column(Integer)
    end_year: Mapped[int | None] = mapped_column(Integer)
    coordinator_member_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("members.id"))
    coordinator_name: Mapped[str | None] = mapped_column(Text)
    budget_share: Mapped[str | None] = mapped_column(Text)
    funding: Mapped[str | None] = mapped_column(Text)
    partners: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    axis_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("research_axes.id"))
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    # Optional cover image (shared `media` table) — same shape as
    # News.image_media_id; shown as the banner on the public /projects cards.
    image_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))

    # Not viewonly, unlike News.members below — the Lab Head manages a
    # project's team directly (PUT /projects/{id}/members), so SQLAlchemy
    # needs to be able to write the association, not just read it.
    members: Mapped[list["Member"]] = relationship(secondary=project_members_table)
    coordinator: Mapped["Member | None"] = relationship(viewonly=True)
    # lazy="joined" so GET /projects doesn't N+1 — mirrors News.image.
    image: Mapped["Media | None"] = relationship(foreign_keys=[image_media_id], viewonly=True, lazy="joined")
    # "Associated Publications" — linked manually (POST/DELETE
    # /projects/{id}/publications), not through this relationship directly;
    # kept viewonly since writes need to record who linked each one
    # (see project_publications_table.linked_by_member_id).
    publications: Mapped[list["Publication"]] = relationship(
        secondary=project_publications_table,
        viewonly=True,
        order_by="Publication.publication_date.desc().nulls_last()",
        lazy="selectin",
    )
    deliverables: Mapped[list["ProjectDeliverable"]] = relationship(
        viewonly=True, order_by="ProjectDeliverable.created_at", lazy="selectin"
    )

    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="confirmed")
    pending_data: Mapped[dict | None] = mapped_column(JSONB)
    initiated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    initiated_role: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("category IN ('national','bilateral','multilateral','international')"),
        CheckConstraint("project_status IN ('ongoing','completed','upcoming')"),
        CheckConstraint("status IN ('confirmed','pending_add','pending_update','pending_delete')"),
        CheckConstraint("initiated_role IN ('admin','lab_head')"),
    )

    @property
    def image_url(self) -> str | None:
        """Presigned MinIO URL for the cover image, computed on read — see
        app/storage.py. Mirrors News.image_url."""
        if not self.image:
            return None
        from . import storage

        return storage.presigned_get_url(self.image.object_key)


class ProjectDeliverable(Base):
    """PDF documents attached to a project (reports, posters, presentations)
    — spec's Research Projects detail page lists these with title/type/
    upload date. Mirrors NewsAttachment's shape (a `media` row per file,
    plus the metadata NewsAttachment doesn't need)."""

    __tablename__ = "project_deliverables"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    media_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"), nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    doc_type: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    media: Mapped["Media"] = relationship(foreign_keys=[media_id], viewonly=True, lazy="joined")

    __table_args__ = (CheckConstraint("doc_type IN ('report','poster','presentation','other')"),)

    @property
    def url(self) -> str:
        from . import storage

        return storage.presigned_get_url(self.media.object_key)

    @property
    def download_url(self) -> str:
        from . import storage

        return storage.presigned_get_url(self.media.object_key, download_filename=self.media.original_filename)

    @property
    def original_filename(self) -> str:
        return self.media.original_filename


class Publication(Base):
    __tablename__ = "publications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    type: Mapped[str] = mapped_column(Text, nullable=False)
    slug: Mapped[str | None] = mapped_column(Text, unique=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    doi: Mapped[str | None] = mapped_column(Text)
    publication_date: Mapped[date | None] = mapped_column(Date)
    axis_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("research_axes.id"))
    abstract: Mapped[str | None] = mapped_column(Text)
    keywords: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    featured: Mapped[bool] = mapped_column(default=False)
    file_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))
    cover_image_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))

    citation_count: Mapped[int | None] = mapped_column(Integer)
    scopus_eid: Mapped[str | None] = mapped_column(Text)
    scopus_url: Mapped[str | None] = mapped_column(Text)
    open_access_type: Mapped[str | None] = mapped_column(Text)
    # Free full-text location for a publication whose PDF isn't self-hosted
    # (file_media_id is null) — a direct OA PDF url or an OA landing page,
    # filled by scripts/backfill_publication_pdfs.py or by hand. The public
    # detail page uses it as the first fallback for its "Read full text"
    # action (then the DOI, then Scopus/OpenAlex).
    oa_url: Mapped[str | None] = mapped_column(Text)
    issue: Mapped[str | None] = mapped_column(Text)
    article_number: Mapped[str | None] = mapped_column(Text)
    page_start: Mapped[str | None] = mapped_column(Text)
    page_end: Mapped[str | None] = mapped_column(Text)

    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="confirmed")
    pending_data: Mapped[dict | None] = mapped_column(JSONB)
    initiated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    initiated_role: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("type IN ('journal','conference','book_chapter','preprint')"),
        CheckConstraint("status IN ('confirmed','pending_add','pending_update','pending_delete','rejected')"),
        # 'system' = created by the publication-discovery job (see
        # app/publication_discovery.py), not by a logged-in user — those rows
        # still go through the normal pending_add approval flow.
        CheckConstraint("initiated_role IN ('admin','lab_head','member','system')"),
    )


@event.listens_for(Publication, "before_insert")
def _assign_publication_slug(mapper, connection, target: Publication) -> None:
    """Auto-fill publications.slug from the title if the creator didn't set
    one — mirrors _assign_member_slug above. PublicationCreate has no
    required slug field, so publications added through the admin/lab_head/
    member "add publication" forms would otherwise stay slug-less (bulk
    imports via scripts/import_scopus_export.py already set one directly),
    leaving the public /publications/{slug} page with nothing to look them up
    by."""
    if target.slug:
        return
    base = slugify(target.title) or "publication"
    slug = base
    suffix = 2
    while connection.execute(text("SELECT 1 FROM publications WHERE slug = :slug"), {"slug": slug}).first():
        slug = f"{base}-{suffix}"
        suffix += 1
    target.slug = slug


class PublicationJournalDetails(Base):
    __tablename__ = "publication_journal_details"

    publication_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("publications.id"), primary_key=True)
    journal_name: Mapped[str] = mapped_column(Text, nullable=False)
    volume: Mapped[str | None] = mapped_column(Text)
    impact_factor: Mapped[float | None] = mapped_column()
    quartile: Mapped[str | None] = mapped_column(Text)
    indexation: Mapped[str | None] = mapped_column(Text)
    journal_website: Mapped[str | None] = mapped_column(Text)
    issn: Mapped[str | None] = mapped_column(Text)


class PublicationConferenceDetails(Base):
    __tablename__ = "publication_conference_details"

    publication_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("publications.id"), primary_key=True)
    conference_name: Mapped[str | None] = mapped_column(Text)
    editors: Mapped[str | None] = mapped_column(Text)
    publisher_link: Mapped[str | None] = mapped_column(Text)
    edition: Mapped[str | None] = mapped_column(Text)
    isbn_issn: Mapped[str | None] = mapped_column(Text)
    # Table 9's conference ranking (A/B/C) — the journal equivalent of
    # PublicationJournalDetails.quartile.
    classification: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (CheckConstraint("classification IN ('A','B','C')"),)


class PublicationBookDetails(Base):
    __tablename__ = "publication_book_details"

    publication_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("publications.id"), primary_key=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    publisher: Mapped[str | None] = mapped_column(Text)
    edition: Mapped[str | None] = mapped_column(Text)
    isbn_issn: Mapped[str | None] = mapped_column(Text)


class PublicationAuthor(Base):
    __tablename__ = "publication_authors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    publication_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("publications.id"), nullable=False)
    author_position: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    is_internal: Mapped[bool] = mapped_column(nullable=False)
    member_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("members.id"))
    external_name: Mapped[str | None] = mapped_column(Text)
    external_email: Mapped[str | None] = mapped_column(Text)
    external_country: Mapped[str | None] = mapped_column(Text)
    external_scopus_author_id: Mapped[str | None] = mapped_column(Text)
    # Table 9's "Author affiliation" — institution of this author on this
    # publication, for internal and external authors alike. Free text (an
    # internal author's institution can vary by publication/time), used for
    # data collection/filtering; never shown on the public listing/detail page.
    affiliation: Mapped[str | None] = mapped_column(Text)
    # How a *system*-discovered internal author was identified — 'orcid'
    # (exact match, high confidence) or 'name' (name + institution search,
    # used when the member has no ORCID on file). Null for every author
    # added through the normal manual/member-submitted flow. Lets the Lab
    # Head review UI flag lower-confidence rows for extra scrutiny.
    match_confidence: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (CheckConstraint("match_confidence IN ('orcid','name')"),)


class PublicationSource(Base):
    """Provenance link recorded by the publication-discovery job — a
    publication can have more than one row here (e.g. indexed by both
    OpenAlex and Crossref), which is how the "same paper on several
    platforms" case is represented without duplicating the Publication
    itself. `source_url` is what the public site links out to."""

    __tablename__ = "publication_sources"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    publication_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("publications.id"), nullable=False)
    source_name: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    external_id: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("source_name IN ('openalex','crossref')"),
        UniqueConstraint("source_name", "external_id"),
    )


class PublicationDiscoveryRun(Base):
    """One row per execution of the publication-discovery job (manual or the
    6-month auto cron) — see app/publication_discovery.py. Read by the
    Lab Head UI to show last-run status/stats and by the scheduler on
    startup to compute when the next automatic run is due."""

    __tablename__ = "publication_discovery_runs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="running")
    triggered_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    members_scanned: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    members_total: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    candidates_found: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    publications_created: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    duplicates_skipped: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    errors: Mapped[list] = mapped_column(JSONB, nullable=False, server_default=text("'[]'"))
    # One-line "what's happening right now" (e.g. "Searching OpenAlex for
    # Nourhene Mabrouk (12/40)...") plus a running, per-member log — both
    # updated (with an incremental commit) as the run progresses, so the Lab
    # Head UI can poll and show live activity instead of just a final count.
    current_step: Mapped[str | None] = mapped_column(Text)
    log: Mapped[list] = mapped_column(JSONB, nullable=False, server_default=text("'[]'"))

    __table_args__ = (CheckConstraint("status IN ('running','completed','failed')"),)


class News(Base):
    __tablename__ = "news"

    # Spec Table 15's fixed taxonomy — every news item (including what used
    # to be the separate Events resource: seminars/conferences/defenses) is
    # exactly one of these, driving the category badge + directory filter.
    CATEGORIES = (
        "phd_defense", "award", "open_opportunity", "seminar",
        "conference", "partnership", "general",
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str | None] = mapped_column(Text, unique=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(Text, nullable=False, server_default="general")
    news_date: Mapped[date] = mapped_column(Date, nullable=False)
    # Optional second date for multi-day items (conferences, seminars) —
    # spec Table 17 calls the detail page's date field "Important Dates"
    # (plural), which a single news_date can't express for those.
    end_date: Mapped[date | None] = mapped_column(Date)
    excerpt: Mapped[str | None] = mapped_column(Text)
    content: Mapped[str | None] = mapped_column(Text)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))

    # Cover image (shared `media` table) and an optional external link for
    # news items that just share/relay another organization's announcement
    # (e.g. a partner institution's Facebook post) instead of a local
    # article.
    image_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))
    # Second, independent media slot — a PDF flyer/document, either uploaded
    # directly or extracted from a shared source_url when the page has no
    # og:image (see app/link_preview.py). Mirrors Publication's
    # file_media_id + cover_image_media_id dual-slot shape.
    document_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))
    source_url: Mapped[str | None] = mapped_column(Text)
    source_name: Mapped[str | None] = mapped_column(Text)

    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="confirmed")
    pending_data: Mapped[dict | None] = mapped_column(JSONB)
    initiated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    initiated_role: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("status IN ('confirmed','pending_add','pending_update','pending_delete')", name="news_status_check"),
        CheckConstraint("initiated_role IN ('admin','lab_head')", name="news_initiated_role_check"),
        CheckConstraint(
            "category IN ('phd_defense','award','open_opportunity','seminar','conference','partnership','general')",
            name="news_category_check",
        ),
    )

    # lazy="joined" so GET /news doesn't N+1 — mirrors Member.photo above.
    image: Mapped["Media | None"] = relationship(foreign_keys=[image_media_id], viewonly=True, lazy="joined")
    document: Mapped["Media | None"] = relationship(foreign_keys=[document_media_id], viewonly=True, lazy="joined")
    attachments: Mapped[list["NewsAttachment"]] = relationship(
        viewonly=True, order_by="NewsAttachment.created_at", lazy="selectin"
    )
    # Inherited from the old standalone Events resource (merged in here so
    # every announcement — including seminars/conferences/defenses — shares
    # one directory and taxonomy). Read-only: populated by
    # scripts/import_scopus_export.py from the Excel's
    # manifestation_membre_postgres sheet, not editable through admin forms.
    members: Mapped[list["Member"]] = relationship(secondary=news_members_table, viewonly=True)

    @property
    def image_url(self) -> str | None:
        """Presigned MinIO URL for the news cover image, computed on read —
        see app/storage.py."""
        if not self.image:
            return None
        from . import storage

        return storage.presigned_get_url(self.image.object_key)

    @property
    def document_url(self) -> str | None:
        if not self.document:
            return None
        from . import storage

        return storage.presigned_get_url(self.document.object_key)

    @property
    def document_download_url(self) -> str | None:
        if not self.document:
            return None
        from . import storage

        return storage.presigned_get_url(self.document.object_key, download_filename=self.document.original_filename)

    @property
    def document_original_filename(self) -> str | None:
        return self.document.original_filename if self.document else None


class NewsAttachment(Base):
    """Extra downloadable files on a news item, beyond the single
    document_media_id "flyer" slot above — spec's News detail page wants
    multiple attachments, not just one."""

    __tablename__ = "news_attachments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    news_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("news.id", ondelete="CASCADE"), nullable=False)
    media_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"), nullable=False)
    label: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    media: Mapped["Media"] = relationship(foreign_keys=[media_id], viewonly=True, lazy="joined")

    @property
    def url(self) -> str:
        from . import storage

        return storage.presigned_get_url(self.media.object_key)

    @property
    def download_url(self) -> str:
        from . import storage

        return storage.presigned_get_url(self.media.object_key, download_filename=self.media.original_filename)

    @property
    def original_filename(self) -> str:
        return self.media.original_filename


class Opportunity(Base):
    __tablename__ = "opportunities"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    opportunity_type: Mapped[str] = mapped_column(Text, nullable=False)
    deadline: Mapped[date | None] = mapped_column(Date)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    open_status: Mapped[str] = mapped_column(Text, nullable=False, server_default="open")
    # Lab-head-defined application form (Google-Forms-style) — a JSON array
    # of {id, label, type, required, options, fixed} field defs, rendered on
    # the public opportunity page and answered into
    # OpportunityApplication.answers below. Only accepted while
    # open_status == 'open' — see routers/opportunities.py's apply_to_opportunity.
    application_form: Mapped[list[dict]] = mapped_column(JSONB, nullable=False, server_default=text("'[]'"))

    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="confirmed")
    pending_data: Mapped[dict | None] = mapped_column(JSONB)
    initiated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    initiated_role: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("opportunity_type IN ('phd','postdoc','internship','job')"),
        CheckConstraint("open_status IN ('open','closed')"),
        CheckConstraint("status IN ('confirmed','pending_add','pending_update','pending_delete')", name="opportunities_status_check"),
        CheckConstraint("initiated_role IN ('admin','lab_head')", name="opportunities_initiated_role_check"),
    )


class OpportunityApplication(Base):
    """One student/candidate submission against an Opportunity's
    `application_form`. Not run through the generic approval workflow —
    applications are private inbound submissions triaged by the Lab Head,
    not published content."""

    __tablename__ = "opportunity_applications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False)
    # {field_id: value}; a "file" field's value is {"media_id": ..., "filename": ...}
    # — resolved to a fresh presigned URL on read (see routers/opportunities.py),
    # since presigned URLs expire and can't be cached in the row.
    answers: Mapped[dict] = mapped_column(JSONB, nullable=False, server_default=text("'{}'"))
    reviewed: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))


class PartnerInstitution(Base):
    """Institutions MEDIATRON partners with, managed directly by the Lab Head
    and shown on the public About page — distinct from Project.partners
    (free-text names mentioned per-project), this is a dedicated, curated
    directory with its own logo/description/social links."""

    __tablename__ = "partner_institutions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    logo_media_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("media.id"))
    website_url: Mapped[str | None] = mapped_column(Text)
    partner_description: Mapped[str | None] = mapped_column(Text)
    partnership_description: Mapped[str | None] = mapped_column(Text)
    social_links: Mapped[dict[str, str]] = mapped_column(JSONB, nullable=False, server_default=text("'{}'"))

    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="confirmed")
    pending_data: Mapped[dict | None] = mapped_column(JSONB)
    initiated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    initiated_role: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint(
            "status IN ('confirmed','pending_add','pending_update','pending_delete')",
            name="partner_institutions_status_check",
        ),
        CheckConstraint("initiated_role IN ('admin','lab_head')", name="partner_institutions_initiated_role_check"),
    )

    logo: Mapped["Media | None"] = relationship(foreign_keys=[logo_media_id], viewonly=True, lazy="joined")

    @property
    def logo_url(self) -> str | None:
        """Presigned MinIO URL for the partner's logo, computed on read —
        see app/storage.py."""
        if not self.logo:
            return None
        from . import storage

        return storage.presigned_get_url(self.logo.object_key)


class RagChunk(Base):
    """Vector store for the chatbot's semantic search (see app/rag.py)."""

    __tablename__ = "rag_chunks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_type: Mapped[str] = mapped_column(Text, nullable=False)
    source_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    chunk_index: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default=text("0"))
    content: Mapped[str] = mapped_column(Text, nullable=False)
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, server_default=text("'{}'"))
    embedding: Mapped[list[float]] = mapped_column(Vector(768), nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))

    __table_args__ = (
        CheckConstraint("source_type IN ('member','publication','project','news')"),
        UniqueConstraint("source_type", "source_id", "chunk_index"),
    )


class ChatQuery(Base):
    """One row per visitor question to the assistant widget — see
    app/chat_log.py. Anonymous (no IP / user id); `session_id` is an
    ephemeral per-widget-mount UUID from the browser, only for grouping the
    turns of one conversation. Written best-effort via POST /rag/query-log;
    pruned nightly to settings.chat_query_retention_days."""

    __tablename__ = "chat_queries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    session_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    question: Mapped[str] = mapped_column(Text, nullable=False)
    lang: Mapped[str | None] = mapped_column(Text)
    route_taken: Mapped[str] = mapped_column(Text, nullable=False)
    answered_by: Mapped[str] = mapped_column(Text, nullable=False)
    fallback_reason: Mapped[str | None] = mapped_column(Text)
    top_similarity: Mapped[float | None] = mapped_column(Float)
    results_count: Mapped[int] = mapped_column(SmallInteger, nullable=False, server_default=text("0"))
    retrieved: Mapped[list] = mapped_column(JSONB, nullable=False, server_default=text("'[]'"))
    result_links: Mapped[list] = mapped_column(JSONB, nullable=False, server_default=text("'[]'"))
    answer_chars: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("0"))
    total_ms: Mapped[int | None] = mapped_column(Integer)
    retrieval_ms: Mapped[int | None] = mapped_column(Integer)
    generation_ms: Mapped[int | None] = mapped_column(Integer)
    error: Mapped[str | None] = mapped_column(Text)


class NewsletterSubscriber(Base):
    """A public visitor who asked to receive the weekly digest (new
    publications / news / projects). Single opt-in — the row is created
    straight away (see routers/newsletter.py) and a welcome email sent.
    `unsubscribe_token` is the opaque token in every email's one-click
    unsubscribe link; unsubscribing DELETES the row. `last_sent_at` is the
    per-subscriber digest watermark: only content confirmed after it (and
    within settings.newsletter_digest_max_lookback_days) goes in the next
    digest. Set to now() at signup, advanced each time a digest is sent."""

    __tablename__ = "newsletter_subscribers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    unsubscribe_token: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    last_sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))


class ContactMessage(Base):
    """One row per submission of the public Contact form. Persisted so nothing
    is lost even if the lab-inbox notification email fails to send.
    `handled` mirrors OpportunityApplication.reviewed — a flag for a future Lab
    Head triage view. Not run through the approval workflow (private inbound
    submission, not published content)."""

    __tablename__ = "contact_messages"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    subject: Mapped[str | None] = mapped_column(Text)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    handled: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=text("now()"))
