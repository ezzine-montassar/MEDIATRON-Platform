import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import media_helpers, storage
from ..config import settings
from ..deps import get_current_user, get_db, require_role
from ..document_processing import DocumentProcessingError, convert_docx_to_pdf, extract_pdf_info
from ..models import (
    Media,
    Member,
    Publication,
    PublicationAuthor,
    PublicationBookDetails,
    PublicationConferenceDetails,
    PublicationJournalDetails,
    PublicationSource,
    User,
)
from ..schemas_publications import (
    PublicationAttachmentOut,
    PublicationAuthorIn,
    PublicationAuthorOut,
    PublicationCountOut,
    PublicationCoverImageFromUrl,
    PublicationCoverImageOut,
    PublicationCreate,
    PublicationOut,
    PublicationSourceOut,
    PublicationUpdate,
)

router = APIRouter(prefix="/publications", tags=["publications"])

_ALLOWED_ATTACHMENT_EXTENSIONS = {".pdf", ".doc", ".docx"}

PENDING_STATUSES = ("pending_add", "pending_update", "pending_delete")

# Which PublicationWriteFields belong on the base `publications` row vs a
# type-specific detail table — used both for create (routing fields to the
# right INSERT) and for applying an approved pending_update.
_BASE_FIELDS = {
    "title", "doi", "publication_date", "abstract", "keywords", "featured",
    "citation_count", "scopus_eid", "scopus_url", "open_access_type", "oa_url",
    "issue", "article_number", "page_start", "page_end",
    "file_media_id", "cover_image_media_id",
}
_PUBLICATION_TYPES = {"journal", "conference", "book_chapter", "preprint"}
# 'preprint' has no type-specific detail table — the base publication fields
# (title/doi/date/abstract) are all it needs per Table 9.
_DETAIL_MODEL_BY_TYPE = {
    "journal": PublicationJournalDetails,
    "conference": PublicationConferenceDetails,
    "book_chapter": PublicationBookDetails,
}
_DETAIL_FIELDS_BY_TYPE = {
    "journal": {"journal_name", "volume", "impact_factor", "quartile", "indexation", "journal_website", "issn"},
    "conference": {"conference_name", "editors", "publisher_link", "edition", "isbn_issn", "classification"},
    "book_chapter": {"publisher", "edition", "isbn_issn", "book_year"},
}


def _get_or_404(db: Session, publication_id: uuid.UUID) -> Publication:
    pub = db.get(Publication, publication_id)
    if pub is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Publication not found.")
    return pub


def _require_own_publication(db: Session, current_user: User, pub: Publication) -> None:
    """Members may only edit/delete publications they're a listed (internal)
    author on — lab_head bypasses this check entirely."""
    is_author = db.execute(
        select(PublicationAuthor.id)
        .join(Member, Member.id == PublicationAuthor.member_id)
        .where(
            PublicationAuthor.publication_id == pub.id,
            PublicationAuthor.is_internal.is_(True),
            Member.user_id == current_user.id,
        )
    ).scalar_one_or_none()
    if is_author is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only edit your own publications.")


def _build_out(db: Session, pub: Publication) -> PublicationOut:
    author_rows = db.execute(
        select(PublicationAuthor, Member)
        .outerjoin(Member, PublicationAuthor.member_id == Member.id)
        .where(PublicationAuthor.publication_id == pub.id)
        .order_by(PublicationAuthor.author_position)
    ).all()
    authors = [
        PublicationAuthorOut(
            position=a.author_position,
            is_internal=a.is_internal,
            member_id=a.member_id,
            member_slug=m.slug if m else None,
            name=f"{m.first_name} {m.last_name}" if m else (a.external_name or ""),
            external_email=a.external_email,
            external_country=a.external_country,
            affiliation=a.affiliation,
            match_confidence=a.match_confidence,
        )
        for a, m in author_rows
    ]
    sources = [
        PublicationSourceOut(source_name=s.source_name, source_url=s.source_url)
        for s in db.execute(select(PublicationSource).where(PublicationSource.publication_id == pub.id)).scalars()
    ]

    out = PublicationOut(
        id=pub.id,
        type=pub.type,
        slug=pub.slug,
        title=pub.title,
        doi=pub.doi,
        publication_date=pub.publication_date,
        abstract=pub.abstract,
        keywords=pub.keywords,
        featured=pub.featured,
        status=pub.status,
        updated_at=pub.updated_at,
        authors=authors,
        sources=sources,
        citation_count=pub.citation_count,
        scopus_eid=pub.scopus_eid,
        scopus_url=pub.scopus_url,
        open_access_type=pub.open_access_type,
        oa_url=pub.oa_url,
        issue=pub.issue,
        article_number=pub.article_number,
        page_start=pub.page_start,
        page_end=pub.page_end,
    )

    if pub.file_media_id:
        file_media = db.get(Media, pub.file_media_id)
        if file_media:
            out.file_media_id = file_media.id
            out.pdf_url = storage.presigned_get_url(file_media.object_key)
            out.pdf_download_url = storage.presigned_get_url(
                file_media.object_key, download_filename=file_media.original_filename
            )
            out.pdf_original_filename = file_media.original_filename
            out.pdf_size_bytes = file_media.size_bytes
            out.pdf_page_count = file_media.page_count
    if pub.cover_image_media_id:
        cover_media = db.get(Media, pub.cover_image_media_id)
        if cover_media:
            out.cover_image_media_id = cover_media.id
            out.cover_image_url = storage.presigned_get_url(cover_media.object_key)

    if pub.type == "journal":
        d = db.get(PublicationJournalDetails, pub.id)
        if d:
            out.journal_name, out.volume, out.impact_factor = d.journal_name, d.volume, d.impact_factor
            out.quartile, out.indexation = d.quartile, d.indexation
            out.journal_website, out.issn = d.journal_website, d.issn
    elif pub.type == "conference":
        d = db.get(PublicationConferenceDetails, pub.id)
        if d:
            out.conference_name, out.editors, out.publisher_link = d.conference_name, d.editors, d.publisher_link
            out.edition, out.isbn_issn, out.classification = d.edition, d.isbn_issn, d.classification
    elif pub.type == "book_chapter":
        d = db.get(PublicationBookDetails, pub.id)
        if d:
            out.publisher, out.edition, out.isbn_issn, out.book_year = d.publisher, d.edition, d.isbn_issn, d.year
    # 'preprint' has no detail table — base fields only.

    return out


def _apply_write_fields(db: Session, pub: Publication, changes: dict) -> None:
    """Apply a {field: value} dict (from a direct edit or an approved
    pending_update) to the base row and, if any fields belong there, the
    type-specific detail table."""
    for field, value in changes.items():
        if field in _BASE_FIELDS:
            setattr(pub, field, value)
    detail_changes = {k: v for k, v in changes.items() if k in _DETAIL_FIELDS_BY_TYPE.get(pub.type, set())}
    if detail_changes:
        detail = db.get(_DETAIL_MODEL_BY_TYPE[pub.type], pub.id)
        if detail:
            for field, value in detail_changes.items():
                setattr(detail, "year" if field == "book_year" else field, value)


def _create_detail_row(db: Session, pub_id: uuid.UUID, pub_type: str, fields: dict) -> None:
    if pub_type == "journal":
        db.add(PublicationJournalDetails(
            publication_id=pub_id,
            journal_name=fields.get("journal_name") or "—",
            volume=fields.get("volume"), impact_factor=fields.get("impact_factor"),
            quartile=fields.get("quartile"), indexation=fields.get("indexation"),
            journal_website=fields.get("journal_website"), issn=fields.get("issn"),
        ))
    elif pub_type == "conference":
        db.add(PublicationConferenceDetails(
            publication_id=pub_id, conference_name=fields.get("conference_name"), editors=fields.get("editors"),
            publisher_link=fields.get("publisher_link"), edition=fields.get("edition"),
            isbn_issn=fields.get("isbn_issn"), classification=fields.get("classification"),
        ))
    elif pub_type == "book_chapter":
        db.add(PublicationBookDetails(
            publication_id=pub_id, year=fields.get("book_year") or datetime.now().year,
            publisher=fields.get("publisher"), edition=fields.get("edition"), isbn_issn=fields.get("isbn_issn"),
        ))
    # 'preprint' has no detail table — nothing to create.


def _verify_media_ownership(db: Session, current_user: User, media_id: uuid.UUID) -> None:
    """A member may only attach media they uploaded themselves — prevents
    guessing/reusing another user's file_media_id. lab_head bypasses this,
    same as _require_own_publication does for publication ownership."""
    media = db.get(Media, media_id)
    if media is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Attachment not found.")
    if current_user.role != "lab_head" and media.uploaded_by != current_user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only attach files you uploaded yourself.")


def _verify_attachment_fields(db: Session, current_user: User, fields: dict) -> None:
    for key in ("file_media_id", "cover_image_media_id"):
        value = fields.get(key)
        if value is not None:
            _verify_media_ownership(db, current_user, value)


def _delete_publication_media(db: Session, file_media_id: uuid.UUID | None, cover_image_media_id: uuid.UUID | None) -> None:
    """Best-effort cleanup of a publication's attached files. Must run after
    the publication row itself has been deleted and flushed — Publication has
    no relationship() to Media (plain FK columns only), so SQLAlchemy has no
    way to know it needs to delete `publications` before `media`; doing it in
    the other order trips the file_media_id/cover_image_media_id foreign key.
    A storage hiccup here must never block the row delete itself."""
    for media_id in (file_media_id, cover_image_media_id):
        if media_id is None:
            continue
        media = db.get(Media, media_id)
        if media is None:
            continue
        try:
            storage.delete_object(media.object_key)
        except Exception:
            pass
        db.delete(media)


@router.post("/attachments", response_model=PublicationAttachmentOut, status_code=status.HTTP_201_CREATED)
def upload_publication_attachment(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
    file: UploadFile = File(...),
) -> PublicationAttachmentOut:
    """Uploads a PDF or Word file, converts Word to PDF if needed, extracts a
    page count/title/authors suggestion and a page-1 cover image, and stores
    both in MinIO — returning ids ready to pass as file_media_id /
    cover_image_media_id on PublicationCreate/Update."""
    filename = file.filename or "upload"
    extension = Path(filename).suffix.lower()
    if extension not in _ALLOWED_ATTACHMENT_EXTENSIONS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only PDF, DOC, and DOCX files are accepted.")

    data = file.file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"File exceeds the {settings.max_upload_size_mb}MB limit.")

    try:
        if extension in (".doc", ".docx"):
            pdf_bytes = convert_docx_to_pdf(data, filename)
        else:
            pdf_bytes = data
        info = extract_pdf_info(pdf_bytes)
    except DocumentProcessingError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))

    prefix = f"publications/{uuid.uuid4()}"
    pdf_key = f"{prefix}/document.pdf"
    storage.upload_bytes(pdf_key, pdf_bytes, "application/pdf")
    file_media = Media(
        bucket=settings.minio_bucket, object_key=pdf_key,
        original_filename=Path(filename).with_suffix(".pdf").name if extension != ".pdf" else filename,
        mime_type="application/pdf", size_bytes=len(pdf_bytes),
        page_count=info.page_count, uploaded_by=current_user.id,
    )
    db.add(file_media)

    cover_media = None
    if info.cover_png:
        cover_key = f"{prefix}/cover.png"
        storage.upload_bytes(cover_key, info.cover_png, "image/png")
        cover_media = Media(
            bucket=settings.minio_bucket, object_key=cover_key,
            original_filename="cover.png", mime_type="image/png",
            size_bytes=len(info.cover_png), uploaded_by=current_user.id,
        )
        db.add(cover_media)

    db.flush()
    db.commit()
    db.refresh(file_media)

    return PublicationAttachmentOut(
        file_media_id=file_media.id,
        cover_image_media_id=cover_media.id if cover_media else None,
        original_filename=file_media.original_filename,
        size_bytes=file_media.size_bytes,
        page_count=info.page_count,
        suggested_title=info.suggested_title,
        suggested_authors=info.suggested_authors,
        pdf_url=storage.presigned_get_url(pdf_key),
        cover_image_url=storage.presigned_get_url(cover_media.object_key) if cover_media else None,
    )


@router.post("/cover-image", response_model=PublicationCoverImageOut, status_code=status.HTTP_201_CREATED)
def upload_publication_cover_image(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
    file: UploadFile = File(...),
) -> PublicationCoverImageOut:
    """A standalone cover image, independent of the PDF-extraction flow —
    ready to pass as cover_image_media_id on PublicationCreate/Update.
    uploaded_by is the caller so _verify_media_ownership passes on save."""
    media = media_helpers.save_image_upload(
        file, key_prefix="publications/covers", uploaded_by=current_user.id, db=db
    )
    return PublicationCoverImageOut(
        cover_image_media_id=media.id, cover_image_url=storage.presigned_get_url(media.object_key)
    )


@router.post("/cover-image-from-url", response_model=PublicationCoverImageOut, status_code=status.HTTP_201_CREATED)
def fetch_publication_cover_image(
    payload: PublicationCoverImageFromUrl,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
) -> PublicationCoverImageOut:
    """Downloads a cover image from a public http(s) URL (SSRF-guarded, see
    app/media_helpers.py) — same result as POST /publications/cover-image."""
    media = media_helpers.save_image_from_url(
        payload.url, key_prefix="publications/covers", uploaded_by=current_user.id, db=db
    )
    return PublicationCoverImageOut(
        cover_image_media_id=media.id, cover_image_url=storage.presigned_get_url(media.object_key)
    )


@router.get("/count", response_model=PublicationCountOut)
def count_publications(
    db: Session = Depends(get_db),
    type: str | None = None,
    year: int | None = None,
    member_id: uuid.UUID | None = None,
) -> PublicationCountOut:
    """Exact totals for the "N publications" counters. A bare COUNT — cheap
    regardless of table size, and never truncated by a list page size. The
    optional filters mirror `list_publications` so a filtered view (e.g. a
    single year, or one member's output) can show an exact number too."""
    base = select(func.count()).select_from(Publication)
    if type:
        base = base.where(Publication.type == type)
    if year:
        base = base.where(func.extract("year", Publication.publication_date) == year)
    if member_id:
        base = base.where(
            Publication.id.in_(select(PublicationAuthor.publication_id).where(PublicationAuthor.member_id == member_id))
        )
    confirmed = db.execute(base.where(Publication.status == "confirmed")).scalar_one()
    pending = db.execute(base.where(Publication.status.in_(PENDING_STATUSES))).scalar_one()
    return PublicationCountOut(confirmed=confirmed, pending=pending, total=confirmed + pending)


@router.get("", response_model=list[PublicationOut])
def list_publications(
    db: Session = Depends(get_db),
    type: str | None = None,
    year: int | None = None,
    member_id: uuid.UUID | None = None,
    limit: int = Query(default=100, le=10000),
    offset: int = 0,
) -> list[PublicationOut]:
    stmt = select(Publication).where(Publication.status == "confirmed")
    if type:
        stmt = stmt.where(Publication.type == type)
    if year:
        stmt = stmt.where(Publication.publication_date.is_not(None))
    if member_id:
        stmt = stmt.where(
            Publication.id.in_(select(PublicationAuthor.publication_id).where(PublicationAuthor.member_id == member_id))
        )
    stmt = stmt.order_by(Publication.publication_date.desc().nulls_last()).limit(limit).offset(offset)
    pubs = list(db.execute(stmt).scalars())
    if year:
        pubs = [p for p in pubs if p.publication_date and p.publication_date.year == year]
    return [_build_out(db, p) for p in pubs]


@router.get("/pending", response_model=list[PublicationOut])
def list_pending_publications(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> list[PublicationOut]:
    pubs = list(db.execute(select(Publication).where(Publication.status.in_(PENDING_STATUSES))).scalars())
    return [_build_out(db, p) for p in pubs]


@router.get("/mine", response_model=list[PublicationOut])
def list_my_publications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PublicationOut]:
    """The current member's own publications, every status included (confirmed,
    still-pending, and rejected) — unlike the public list, which only ever
    shows confirmed rows. Powers the "My publications" dashboard."""
    own_member = db.execute(select(Member).where(Member.user_id == current_user.id)).scalar_one_or_none()
    if own_member is None:
        return []
    stmt = (
        select(Publication)
        .join(PublicationAuthor, PublicationAuthor.publication_id == Publication.id)
        .where(PublicationAuthor.member_id == own_member.id)
        .order_by(Publication.created_at.desc())
    )
    pubs = list(db.execute(stmt).scalars())
    return [_build_out(db, p) for p in pubs]


@router.get("/slug/{slug}", response_model=PublicationOut)
def get_publication_by_slug(slug: str, db: Session = Depends(get_db)) -> PublicationOut:
    pub = db.execute(
        select(Publication).where(Publication.slug == slug, Publication.status == "confirmed")
    ).scalar_one_or_none()
    if pub is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Publication not found.")
    return _build_out(db, pub)


@router.get("/{publication_id}", response_model=PublicationOut)
def get_publication(publication_id: uuid.UUID, db: Session = Depends(get_db)) -> PublicationOut:
    pub = db.get(Publication, publication_id)
    if pub is None or pub.status != "confirmed":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Publication not found.")
    return _build_out(db, pub)


@router.post("", response_model=PublicationOut, status_code=status.HTTP_201_CREATED)
def create_publication(
    payload: PublicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
) -> PublicationOut:
    if payload.type not in _PUBLICATION_TYPES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid publication type.")
    _verify_attachment_fields(db, current_user, payload.model_dump(include={"file_media_id", "cover_image_media_id"}))

    # Members manage their own publications without Lab Head review — a
    # manual submission (member or lab_head) is published straight away. The
    # publication-discovery job still creates its finds as pending_add (see
    # app/publication_discovery.py); those keep going through the queue.
    now = datetime.now(timezone.utc)
    pub = Publication(
        type=payload.type,
        slug=payload.slug,
        title=payload.title,
        doi=payload.doi,
        publication_date=payload.publication_date,
        abstract=payload.abstract,
        keywords=payload.keywords or [],
        featured=payload.featured or False,
        citation_count=payload.citation_count,
        scopus_eid=payload.scopus_eid,
        scopus_url=payload.scopus_url,
        open_access_type=payload.open_access_type,
        oa_url=payload.oa_url,
        issue=payload.issue,
        article_number=payload.article_number,
        page_start=payload.page_start,
        page_end=payload.page_end,
        file_media_id=payload.file_media_id,
        cover_image_media_id=payload.cover_image_media_id,
        status="confirmed",
        initiated_by=current_user.id,
        initiated_role=current_user.role,
        reviewed_by=current_user.id,
        reviewed_at=now,
    )
    db.add(pub)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "A publication with this slug already exists.")

    _create_detail_row(db, pub.id, payload.type, payload.model_dump())

    authors = list(payload.authors)
    if current_user.role == "member":
        own_member = db.execute(select(Member).where(Member.user_id == current_user.id)).scalar_one_or_none()
        if own_member and not any(a.is_internal and a.member_id == own_member.id for a in authors):
            authors = [PublicationAuthorIn(is_internal=True, member_id=own_member.id)] + authors

    for i, a in enumerate(authors, start=1):
        db.add(PublicationAuthor(
            publication_id=pub.id, author_position=i, is_internal=a.is_internal,
            member_id=a.member_id, external_name=a.external_name,
            external_email=a.external_email, external_country=a.external_country,
            affiliation=a.affiliation,
        ))

    db.commit()
    db.refresh(pub)
    return _build_out(db, pub)


@router.patch("/{publication_id}", response_model=PublicationOut)
def update_publication(
    publication_id: uuid.UUID,
    payload: PublicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
) -> PublicationOut:
    pub = _get_or_404(db, publication_id)
    changes = payload.model_dump(exclude_unset=True)
    _verify_attachment_fields(db, current_user, changes)

    if current_user.role == "lab_head":
        if pub.status in PENDING_STATUSES:
            raise HTTPException(status.HTTP_409_CONFLICT, "A change is already pending.")
        _apply_write_fields(db, pub, changes)
        pub.reviewed_by = current_user.id
        pub.reviewed_at = datetime.now(timezone.utc)
    else:
        _require_own_publication(db, current_user, pub)
        _apply_write_fields(db, pub, changes)
        # A member's own publications are no longer gated by Lab Head review —
        # edits apply immediately, same as the lab_head branch above. The lone
        # exception: a still-unreviewed publication-discovery find
        # (initiated_role='system') stays in the approval queue even after the
        # member refines it, so an auto-imported record still gets a human check.
        if not (pub.status == "pending_add" and pub.initiated_role == "system"):
            pub.status = "confirmed"
            pub.pending_data = None
            pub.reviewed_by = current_user.id
            pub.reviewed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(pub)
    return _build_out(db, pub)


@router.delete("/{publication_id}", response_model=PublicationOut | None)
def delete_publication(
    publication_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
) -> PublicationOut | None:
    pub = _get_or_404(db, publication_id)

    if current_user.role == "member":
        # Members delete their own publications outright — no Lab Head review.
        # A legacy in-flight edit/delete request on the row is the only block.
        _require_own_publication(db, current_user, pub)
        if pub.status in ("pending_update", "pending_delete"):
            raise HTTPException(status.HTTP_409_CONFLICT, "A change is already pending.")
    elif pub.status in PENDING_STATUSES:
        # lab_head: a row mid-review is resolved through approve/reject.
        raise HTTPException(status.HTTP_409_CONFLICT, "A change is already pending.")

    file_media_id, cover_image_media_id = pub.file_media_id, pub.cover_image_media_id
    db.delete(pub)
    db.flush()
    _delete_publication_media(db, file_media_id, cover_image_media_id)
    db.commit()
    return None


@router.post("/{publication_id}/approve", response_model=PublicationOut | None)
def approve_publication(
    publication_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
) -> PublicationOut | None:
    pub = _get_or_404(db, publication_id)

    if pub.status == "pending_add":
        pub.status = "confirmed"
    elif pub.status == "pending_update":
        _apply_write_fields(db, pub, pub.pending_data or {})
        pub.status = "confirmed"
        pub.pending_data = None
    elif pub.status == "pending_delete":
        file_media_id, cover_image_media_id = pub.file_media_id, pub.cover_image_media_id
        db.delete(pub)
        db.flush()
        _delete_publication_media(db, file_media_id, cover_image_media_id)
        db.commit()
        return None
    else:
        raise HTTPException(status.HTTP_409_CONFLICT, "Nothing pending for this publication.")

    pub.reviewed_by = current_user.id
    pub.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pub)
    return _build_out(db, pub)


@router.post("/{publication_id}/reject", response_model=PublicationOut | None)
def reject_publication(
    publication_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
) -> PublicationOut | None:
    pub = _get_or_404(db, publication_id)

    if pub.status == "pending_add":
        # Kept (not deleted) so the member still sees it in their own
        # dashboard, marked as rejected — it's just never public.
        pub.status = "rejected"
    elif pub.status in ("pending_update", "pending_delete"):
        pub.status = "confirmed"
        pub.pending_data = None
    else:
        raise HTTPException(status.HTTP_409_CONFLICT, "Nothing pending for this publication.")

    pub.reviewed_by = current_user.id
    pub.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pub)
    return _build_out(db, pub)
