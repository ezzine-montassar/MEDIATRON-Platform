"""MinIO-backed object storage for publication attachments (PDFs, cover
images) — see app/models.py's `Media` table for the row that tracks each
object's bucket/key/filename/size.

Client is loaded once per process (mirrors app/embeddings.py's
@lru_cache(1) pattern for the local sentence-transformers model) rather than
reconnecting on every call.
"""

from datetime import timedelta
from functools import lru_cache

from minio import Minio
from minio.error import S3Error

from .config import settings


@lru_cache(maxsize=1)
def _get_client() -> Minio:
    client = Minio(
        settings.minio_endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=settings.minio_secure,
    )
    if not client.bucket_exists(settings.minio_bucket):
        client.make_bucket(settings.minio_bucket)
    return client


@lru_cache(maxsize=1)
def _get_public_client() -> Minio:
    """Client used only to sign URLs handed to the browser — separate from
    _get_client() so a future containerized API can talk to MinIO over an
    internal address while presigned URLs still point somewhere the browser
    can reach. Defaults to the same endpoint when minio_public_endpoint is
    unset (today's case: the API runs on the host, same as the browser)."""
    endpoint = settings.minio_public_endpoint or settings.minio_endpoint
    if endpoint == settings.minio_endpoint:
        return _get_client()
    return Minio(
        endpoint,
        access_key=settings.minio_access_key,
        secret_key=settings.minio_secret_key,
        secure=settings.minio_secure,
    )


def upload_bytes(object_key: str, data: bytes, content_type: str) -> None:
    import io

    _get_client().put_object(
        settings.minio_bucket,
        object_key,
        io.BytesIO(data),
        length=len(data),
        content_type=content_type,
    )


def delete_object(object_key: str) -> None:
    """Best-effort delete — a missing/already-gone object is not an error."""
    try:
        _get_client().remove_object(settings.minio_bucket, object_key)
    except S3Error:
        pass


def presigned_get_url(
    object_key: str,
    expiry: timedelta = timedelta(hours=1),
    download_filename: str | None = None,
) -> str:
    """A plain call renders inline (browsers preview a PDF/image in-tab
    instead of saving it) — pass download_filename to force a "Save As"
    download instead, via the standard S3 response-content-disposition
    override, so viewing and downloading can be distinct actions on the
    same object without two copies in storage."""
    response_headers = None
    if download_filename:
        response_headers = {"response-content-disposition": f'attachment; filename="{download_filename}"'}
    return _get_public_client().presigned_get_object(
        settings.minio_bucket, object_key, expires=expiry, response_headers=response_headers
    )
