import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import media_helpers, storage
from ..approval_workflow import build_approval_router
from ..config import settings
from ..deps import get_db, require_role
from ..document_processing import DocumentProcessingError, extract_pdf_info
from ..email import send_event_pending_review_email
from ..link_preview import LinkPreviewError, extract_link_preview, fetch_resource
from ..models import Media, News, NewsAttachment, User
from ..schemas_news import (
    NewsAttachmentOut,
    NewsCreate,
    NewsImageFromUrlRequest,
    NewsImageOut,
    NewsLinkPreviewOut,
    NewsLinkPreviewRequest,
    NewsOut,
    NewsUpdate,
)

_ALLOWED_IMAGE_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
_ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}

_ALLOWED_ATTACHMENT_TYPES = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def _save_media(*, object_key: str, data: bytes, mime_type: str, filename: str, uploaded_by: uuid.UUID, db: Session) -> Media:
    storage.upload_bytes(object_key, data, mime_type)
    media = Media(
        bucket=settings.minio_bucket, object_key=object_key,
        original_filename=filename, mime_type=mime_type,
        size_bytes=len(data), uploaded_by=uploaded_by,
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return media


# A news item stays publicly visible while its removal is only *requested* by
# the Admin (pending_delete) — it disappears from the site only once the Lab
# Head approves the deletion. Every other status behaves as "confirmed only".
_PUBLIC_STATUSES = ("confirmed", "pending_delete")


def _register_pre_id_routes(router: APIRouter) -> None:
    @router.get("/slug/{slug}", response_model=NewsOut)
    def get_news_by_slug(slug: str, db: Session = Depends(get_db)) -> News:
        item = db.execute(
            select(News).where(News.slug == slug, News.status.in_(_PUBLIC_STATUSES))
        ).scalar_one_or_none()
        if item is None:
            # News has no auto-generated slug (unlike Member/Publication) and
            # the admin form doesn't expose one either, so most items are
            # created with slug=None — the public listing links by
            # `news.slug ?? news.id` (see toDisplayNews), so fall back to an
            # id lookup here the same way get_member_by_slug does, or those
            # links would 404.
            try:
                item_id = uuid.UUID(slug)
            except ValueError:
                item_id = None
            if item_id is not None:
                item = db.execute(
                    select(News).where(News.id == item_id, News.status.in_(_PUBLIC_STATUSES))
                ).scalar_one_or_none()
        if item is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "News item not found.")
        return item

    @router.post("/image", response_model=NewsImageOut, status_code=status.HTTP_201_CREATED)
    def upload_news_image(
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head", "admin")),
        file: UploadFile = File(...),
    ) -> NewsImageOut:
        """Uploads a cover image, ready to attach via image_media_id on
        NewsCreate/Update — mirrors POST /members/photo's upload-then-attach
        shape."""
        filename = file.filename or "image"
        extension = Path(filename).suffix.lower()
        mime_type = _ALLOWED_IMAGE_TYPES.get(extension)
        if mime_type is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only JPEG, PNG, and WEBP images are accepted.")

        data = file.file.read()
        max_bytes = settings.max_photo_size_mb * 1024 * 1024
        if len(data) > max_bytes:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Image exceeds the {settings.max_photo_size_mb}MB limit.")

        object_key = f"news/{uuid.uuid4()}/image{extension}"
        media = _save_media(object_key=object_key, data=data, mime_type=mime_type, filename=filename, uploaded_by=current_user.id, db=db)

        return NewsImageOut(image_media_id=media.id, image_url=storage.presigned_get_url(object_key))

    @router.post("/image-from-url", response_model=NewsImageOut, status_code=status.HTTP_201_CREATED)
    def fetch_news_image(
        payload: NewsImageFromUrlRequest,
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head", "admin")),
    ) -> NewsImageOut:
        """Downloads a cover image from a direct http(s) image URL
        (SSRF-guarded, see app/media_helpers.py) — same result as
        POST /news/image. For pasting a whole article/post link instead, use
        POST /news/link-preview."""
        media = media_helpers.save_image_from_url(
            payload.url, key_prefix=f"news/{uuid.uuid4()}", uploaded_by=current_user.id, db=db
        )
        return NewsImageOut(image_media_id=media.id, image_url=storage.presigned_get_url(media.object_key))

    @router.post("/link-preview", response_model=NewsLinkPreviewOut)
    def fetch_link_preview(
        payload: NewsLinkPreviewRequest,
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head", "admin")),
    ) -> NewsLinkPreviewOut:
        """Reads a shared source_url's Open Graph tags so the admin doesn't
        have to manually re-download an image/description — see
        app/link_preview.py for the SSRF-guarded fetch. Best-effort: text
        suggestions are returned even if the image/document download fails,
        and this never touches image_media_id/document_media_id directly —
        the frontend applies suggestions to the form explicitly, same as
        the publications attachment "extracted" panel."""
        try:
            preview = extract_link_preview(payload.url)
        except LinkPreviewError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))

        image_media_id: uuid.UUID | None = None
        image_url: str | None = None
        document_media_id: uuid.UUID | None = None
        document_url: str | None = None
        document_original_filename: str | None = None

        if preview.image_url:
            try:
                image_bytes = fetch_resource(
                    preview.image_url,
                    max_bytes=settings.max_photo_size_mb * 1024 * 1024,
                    accept_content_types=_ALLOWED_IMAGE_CONTENT_TYPES,
                )
                extension = Path(preview.image_url.split("?")[0]).suffix.lower() or ".jpg"
                if extension not in _ALLOWED_IMAGE_TYPES:
                    extension = ".jpg"
                mime_type = _ALLOWED_IMAGE_TYPES[extension]
                object_key = f"news/{uuid.uuid4()}/image{extension}"
                media = _save_media(
                    object_key=object_key, data=image_bytes, mime_type=mime_type,
                    filename=f"link-preview{extension}", uploaded_by=current_user.id, db=db,
                )
                image_media_id, image_url = media.id, storage.presigned_get_url(object_key)
            except LinkPreviewError:
                pass  # best-effort — text suggestions still stand on their own

        elif preview.document_url:
            try:
                pdf_bytes = fetch_resource(
                    preview.document_url,
                    max_bytes=settings.max_upload_size_mb * 1024 * 1024,
                    accept_content_types={"application/pdf"},
                )
                pdf_key = f"news/{uuid.uuid4()}/document.pdf"
                pdf_filename = Path(preview.document_url.split("?")[0]).name or "document.pdf"
                pdf_media = _save_media(
                    object_key=pdf_key, data=pdf_bytes, mime_type="application/pdf",
                    filename=pdf_filename, uploaded_by=current_user.id, db=db,
                )
                document_media_id = pdf_media.id
                document_url = storage.presigned_get_url(pdf_key)
                document_original_filename = pdf_filename

                info = extract_pdf_info(pdf_bytes)
                if info.cover_png:
                    cover_key = f"news/{uuid.uuid4()}/image.png"
                    cover_media = _save_media(
                        object_key=cover_key, data=info.cover_png, mime_type="image/png",
                        filename="cover.png", uploaded_by=current_user.id, db=db,
                    )
                    image_media_id, image_url = cover_media.id, storage.presigned_get_url(cover_key)
            except (LinkPreviewError, DocumentProcessingError):
                pass  # best-effort — text suggestions still stand on their own

        return NewsLinkPreviewOut(
            suggested_title=preview.title,
            suggested_excerpt=preview.description,
            suggested_source_name=preview.site_name,
            image_media_id=image_media_id,
            image_url=image_url,
            document_media_id=document_media_id,
            document_url=document_url,
            document_original_filename=document_original_filename,
        )


def _notify_lab_head_pending(db: Session, item: News, action: str) -> None:
    """Best-effort heads-up to the Lab Head when the Admin parks an
    event/news change for review — mirrors routers/contact.py's
    fire-and-forget email. `action` is one of pending_add / pending_update /
    pending_delete."""
    head = (
        db.execute(select(User).where(User.role == "lab_head", User.is_active.is_(True)))
        .scalars()
        .first()
    )
    if head is None:
        return
    try:
        send_event_pending_review_email(
            head.email,
            title=item.title,
            action=action,
            review_url=f"{settings.frontend_base_url}/lab-head/pending",
        )
    except Exception as exc:  # noqa: BLE001 — delivery is best-effort
        print(f"[news] pending-review email to {head.email} failed: {exc}")


router = build_approval_router(
    prefix="/news",
    tags=["news"],
    model=News,
    create_schema=NewsCreate,
    update_schema=NewsUpdate,
    out_schema=NewsOut,
    not_found_message="News item not found.",
    conflict_message="A news item with this slug already exists.",
    pre_id_routes=_register_pre_id_routes,
    # The Lab Head publishes events/news directly; the Admin may only submit
    # them for review — nothing goes public until the Lab Head approves. The
    # Admin may still delete an item that hasn't been approved yet (see
    # approval_workflow.build_approval_router's delete route).
    writer_roles=("lab_head",),
    proposer_roles=("admin",),
    notify_pending=_notify_lab_head_pending,
    public_statuses=_PUBLIC_STATUSES,
)


@router.post("/{news_id}/attachments", response_model=NewsAttachmentOut, status_code=status.HTTP_201_CREATED)
def upload_news_attachment(
    news_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "admin")),
    file: UploadFile = File(...),
    label: str | None = Form(None),
) -> NewsAttachment:
    """One of possibly several downloadable files on a news item — spec's
    News detail page wants multiple attachments, beyond the single
    document_media_id "flyer" slot."""
    news_item = db.get(News, news_id)
    if news_item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "News item not found.")

    filename = file.filename or "attachment"
    extension = Path(filename).suffix.lower()
    mime_type = _ALLOWED_ATTACHMENT_TYPES.get(extension)
    if mime_type is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only PDF, DOC, DOCX, JPEG, and PNG files are accepted.")

    data = file.file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"File exceeds the {settings.max_upload_size_mb}MB limit.")

    object_key = f"news/{news_id}/attachments/{uuid.uuid4()}{extension}"
    media = _save_media(object_key=object_key, data=data, mime_type=mime_type, filename=filename, uploaded_by=current_user.id, db=db)

    attachment = NewsAttachment(news_id=news_id, media_id=media.id, label=label)
    db.add(attachment)
    db.commit()
    db.refresh(attachment)
    return attachment


@router.delete("/attachments/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_news_attachment(
    attachment_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head", "admin")),
) -> None:
    attachment = db.get(NewsAttachment, attachment_id)
    if attachment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Attachment not found.")
    db.delete(attachment)
    db.commit()
