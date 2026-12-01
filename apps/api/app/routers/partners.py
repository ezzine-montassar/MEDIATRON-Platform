import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from .. import storage
from ..approval_workflow import build_approval_router
from ..config import settings
from ..deps import get_db, require_role
from ..models import Media, PartnerInstitution, User
from ..schemas_partners import (
    PartnerInstitutionCreate,
    PartnerInstitutionOut,
    PartnerInstitutionUpdate,
    PartnerLogoOut,
)

_ALLOWED_IMAGE_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def _register_pre_id_routes(router: APIRouter) -> None:
    @router.post("/logo", response_model=PartnerLogoOut, status_code=status.HTTP_201_CREATED)
    def upload_partner_logo(
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head")),
        file: UploadFile = File(...),
    ) -> PartnerLogoOut:
        """Uploads a partner logo, ready to attach via logo_media_id on
        PartnerInstitutionCreate/Update — mirrors POST /news/image's
        upload-then-attach shape."""
        filename = file.filename or "logo"
        extension = Path(filename).suffix.lower()
        mime_type = _ALLOWED_IMAGE_TYPES.get(extension)
        if mime_type is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only JPEG, PNG, and WEBP images are accepted.")

        data = file.file.read()
        max_bytes = settings.max_photo_size_mb * 1024 * 1024
        if len(data) > max_bytes:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Image exceeds the {settings.max_photo_size_mb}MB limit.")

        object_key = f"partners/{uuid.uuid4()}/logo{extension}"
        storage.upload_bytes(object_key, data, mime_type)
        media = Media(
            bucket=settings.minio_bucket, object_key=object_key,
            original_filename=filename, mime_type=mime_type,
            size_bytes=len(data), uploaded_by=current_user.id,
        )
        db.add(media)
        db.commit()
        db.refresh(media)

        return PartnerLogoOut(logo_media_id=media.id, logo_url=storage.presigned_get_url(object_key))


router = build_approval_router(
    prefix="/partners",
    tags=["partners"],
    model=PartnerInstitution,
    create_schema=PartnerInstitutionCreate,
    update_schema=PartnerInstitutionUpdate,
    out_schema=PartnerInstitutionOut,
    not_found_message="Partner institution not found.",
    conflict_message="An equivalent record already exists.",
    pre_id_routes=_register_pre_id_routes,
)
