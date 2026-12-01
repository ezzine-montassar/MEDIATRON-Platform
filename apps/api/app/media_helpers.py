"""Shared helpers for storing an image in MinIO as a `Media` row — used by
the "cover image" upload / "fetch image from a web URL" endpoints on
projects, publications, and news.

Factors out the `_save_media` body that was copy-pasted into
routers/projects.py and routers/news.py, and adds the from-URL variant
(SSRF-guarded via app/link_preview.py's fetch_resource — the one place the
app makes an outbound HTTP request on a user's behalf).
"""

import uuid
from pathlib import Path
from urllib.parse import urlparse

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from . import storage
from .config import settings
from .link_preview import LinkPreviewError, fetch_resource
from .models import Media

# Extension -> MIME for the image types accepted anywhere in the app. Mirrors
# routers/news.py's _ALLOWED_IMAGE_TYPES; kept here so the projects/
# publications endpoints don't each re-declare it.
IMAGE_EXT_MIME = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}


def save_media(
    *, object_key: str, data: bytes, mime_type: str, filename: str, uploaded_by: uuid.UUID, db: Session
) -> Media:
    storage.upload_bytes(object_key, data, mime_type)
    media = Media(
        bucket=settings.minio_bucket,
        object_key=object_key,
        original_filename=filename,
        mime_type=mime_type,
        size_bytes=len(data),
        uploaded_by=uploaded_by,
    )
    db.add(media)
    db.commit()
    db.refresh(media)
    return media


def _sniff_image(data: bytes) -> tuple[str, str] | None:
    """(extension, mime) from magic bytes — fetch_resource() only hands back
    bytes, not the response Content-Type, so recover the real type here
    instead of trusting the URL suffix."""
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg", "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png", "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp", "image/webp"
    return None


def save_image_upload(file: UploadFile, *, key_prefix: str, uploaded_by: uuid.UUID, db: Session) -> Media:
    """Validate + store a browser-uploaded image. `key_prefix` is the MinIO
    "folder" (e.g. "projects/covers")."""
    filename = file.filename or "image"
    extension = Path(filename).suffix.lower()
    mime_type = IMAGE_EXT_MIME.get(extension)
    if mime_type is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only JPEG, PNG, and WEBP images are accepted.")

    data = file.file.read()
    max_bytes = settings.max_photo_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Image exceeds the {settings.max_photo_size_mb}MB limit.")

    object_key = f"{key_prefix}/{uuid.uuid4()}{extension}"
    return save_media(
        object_key=object_key, data=data, mime_type=mime_type, filename=filename, uploaded_by=uploaded_by, db=db
    )


def save_image_from_url(url: str, *, key_prefix: str, uploaded_by: uuid.UUID, db: Session) -> Media:
    """Download an image from a public http(s) URL and store it. SSRF-guarded
    by fetch_resource (scheme allow-list, private-IP block, redirect
    re-validation). A LinkPreviewError message is safe to show the user."""
    max_bytes = settings.max_photo_size_mb * 1024 * 1024
    try:
        data = fetch_resource(url, max_bytes=max_bytes, accept_content_types=_IMAGE_CONTENT_TYPES)
    except LinkPreviewError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))

    sniffed = _sniff_image(data)
    if sniffed is None:
        suffix = Path(urlparse(url).path).suffix.lower()
        sniffed = (suffix, IMAGE_EXT_MIME[suffix]) if suffix in IMAGE_EXT_MIME else (".jpg", "image/jpeg")
    extension, mime_type = sniffed

    filename = Path(urlparse(url).path).name or f"image{extension}"
    object_key = f"{key_prefix}/{uuid.uuid4()}{extension}"
    return save_media(
        object_key=object_key, data=data, mime_type=mime_type, filename=filename, uploaded_by=uploaded_by, db=db
    )
