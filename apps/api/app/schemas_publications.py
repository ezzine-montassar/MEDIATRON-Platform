import uuid
from datetime import date, datetime

from pydantic import BaseModel


class PublicationAuthorOut(BaseModel):
    position: int
    is_internal: bool
    member_id: uuid.UUID | None
    member_slug: str | None = None
    name: str
    external_email: str | None = None
    external_country: str | None = None
    # Institution of this author on this publication (Table 9's "Author
    # affiliation") — data-collection/filtering only, never shown publicly.
    affiliation: str | None = None
    # Set only for internal authors added by the discovery job — 'orcid'
    # (exact match) or 'name' (name+institution search, lower confidence).
    # None for every manually/member-added author.
    match_confidence: str | None = None


class PublicationSourceOut(BaseModel):
    """A provenance link recorded by the discovery job — where a discovered
    publication was actually found, so visitors (and the Lab Head, before
    approving) can click through and verify it on the original site."""

    source_name: str
    source_url: str


class PublicationCountOut(BaseModel):
    """Authoritative totals for the various "N publications" counters — a
    plain SELECT count(*), so the number is always exact and never bounded
    by whatever page size a list request happened to use."""

    confirmed: int
    pending: int
    total: int


class PublicationOut(BaseModel):
    id: uuid.UUID
    type: str
    slug: str | None
    title: str
    doi: str | None
    publication_date: date | None
    abstract: str | None
    keywords: list[str]
    featured: bool
    status: str
    # Exposed so the Home page's "Latest Publications" preview can sort by
    # most recently added/updated rather than by publication_date, which
    # reflects when the work was published, not when it was entered here.
    updated_at: datetime
    authors: list[PublicationAuthorOut]
    sources: list[PublicationSourceOut] = []

    # Attachment (see app/storage.py / app/models.py's Media table) — urls are
    # presigned, short-lived, and regenerated on every read.
    file_media_id: uuid.UUID | None = None
    pdf_url: str | None = None
    pdf_download_url: str | None = None
    pdf_original_filename: str | None = None
    pdf_size_bytes: int | None = None
    pdf_page_count: int | None = None
    cover_image_media_id: uuid.UUID | None = None
    cover_image_url: str | None = None

    # Scopus metadata (from scripts/import_scopus_export.py) — applies
    # uniformly across types, so not split into the per-type sections below.
    citation_count: int | None = None
    scopus_eid: str | None = None
    scopus_url: str | None = None
    open_access_type: str | None = None
    # Free full-text URL when no PDF is self-hosted — the public detail page's
    # first fallback for "Read full text" (see routers/publications._build_out).
    oa_url: str | None = None
    issue: str | None = None
    article_number: str | None = None
    page_start: str | None = None
    page_end: str | None = None

    # journal
    journal_name: str | None = None
    volume: str | None = None
    impact_factor: float | None = None
    quartile: str | None = None
    indexation: str | None = None
    journal_website: str | None = None
    issn: str | None = None

    # conference
    conference_name: str | None = None
    editors: str | None = None
    publisher_link: str | None = None
    edition: str | None = None
    isbn_issn: str | None = None
    classification: str | None = None

    # book chapter (shares edition + isbn_issn with conference)
    publisher: str | None = None
    book_year: int | None = None


class PublicationAuthorIn(BaseModel):
    is_internal: bool
    member_id: uuid.UUID | None = None
    external_name: str | None = None
    external_email: str | None = None
    external_country: str | None = None
    affiliation: str | None = None


class PublicationWriteFields(BaseModel):
    title: str | None = None
    doi: str | None = None
    publication_date: date | None = None
    abstract: str | None = None
    keywords: list[str] | None = None
    featured: bool | None = None
    citation_count: int | None = None
    scopus_eid: str | None = None
    scopus_url: str | None = None
    open_access_type: str | None = None
    oa_url: str | None = None
    issue: str | None = None
    article_number: str | None = None
    page_start: str | None = None
    page_end: str | None = None
    journal_name: str | None = None
    volume: str | None = None
    impact_factor: float | None = None
    quartile: str | None = None
    indexation: str | None = None
    journal_website: str | None = None
    issn: str | None = None
    conference_name: str | None = None
    editors: str | None = None
    publisher_link: str | None = None
    edition: str | None = None
    isbn_issn: str | None = None
    classification: str | None = None
    publisher: str | None = None
    book_year: int | None = None

    # Attachment — ids of already-uploaded Media rows from
    # POST /publications/attachments (see routers/publications.py).
    file_media_id: uuid.UUID | None = None
    cover_image_media_id: uuid.UUID | None = None


class PublicationCreate(PublicationWriteFields):
    type: str
    title: str
    slug: str | None = None
    authors: list[PublicationAuthorIn] = []


class PublicationUpdate(PublicationWriteFields):
    pass


class PublicationAttachmentOut(BaseModel):
    """Response for POST /publications/attachments — an already-uploaded,
    already-extracted file, ready to pass into PublicationCreate/Update as
    file_media_id/cover_image_media_id."""

    file_media_id: uuid.UUID
    cover_image_media_id: uuid.UUID | None
    original_filename: str
    size_bytes: int
    page_count: int
    suggested_title: str | None
    suggested_authors: list[str]
    pdf_url: str
    cover_image_url: str | None


class PublicationCoverImageOut(BaseModel):
    """Response for POST /publications/cover-image and
    /publications/cover-image-from-url — a standalone cover image
    (independent of the PDF-extraction flow), ready to pass as
    cover_image_media_id on PublicationCreate/Update."""

    cover_image_media_id: uuid.UUID
    cover_image_url: str


class PublicationCoverImageFromUrl(BaseModel):
    """Body for POST /publications/cover-image-from-url."""

    url: str
