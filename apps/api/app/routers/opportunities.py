import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import storage
from ..approval_workflow import build_approval_router
from ..config import settings
from ..deps import get_db, require_role
from ..models import Media, Opportunity, OpportunityApplication, User
from ..schemas_opportunities import (
    OpportunityApplicationAck,
    OpportunityApplicationOut,
    OpportunityApplicationReviewUpdate,
    OpportunityCreate,
    OpportunityOut,
    OpportunityUpdate,
    deadline_has_passed,
)

_ALLOWED_APPLICATION_FILE_TYPES = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


def _resolve_answers(answers: dict, db: Session) -> dict:
    """Replaces {"media_id": ..., "filename": ...} file answers with a fresh
    presigned download url — done at read time since presigned urls expire
    (see storage.presigned_get_url) and so can't be cached in the row."""
    media_ids = [v["media_id"] for v in answers.values() if isinstance(v, dict) and "media_id" in v]
    if not media_ids:
        return answers
    media_by_id = {str(m.id): m for m in db.execute(select(Media).where(Media.id.in_(media_ids))).scalars()}
    resolved = {}
    for field_id, value in answers.items():
        if isinstance(value, dict) and "media_id" in value:
            media = media_by_id.get(value["media_id"])
            resolved[field_id] = {
                **value,
                "url": storage.presigned_get_url(media.object_key, download_filename=media.original_filename)
                if media
                else None,
            }
        else:
            resolved[field_id] = value
    return resolved


def _register_pre_id_routes(router: APIRouter) -> None:
    @router.post("/{opportunity_id}/apply", response_model=OpportunityApplicationAck, status_code=status.HTTP_201_CREATED)
    async def apply_to_opportunity(
        opportunity_id: uuid.UUID,
        request: Request,
        db: Session = Depends(get_db),
    ) -> OpportunityApplicationAck:
        """Public — no auth. Submits an application against the opportunity's
        own `application_form`. Fields are fully dynamic (defined by the Lab
        Head), so this reads the raw multipart body instead of a fixed
        Pydantic model."""
        opportunity = db.execute(
            select(Opportunity).where(Opportunity.id == opportunity_id, Opportunity.status == "confirmed")
        ).scalar_one_or_none()
        if opportunity is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Opportunity not found.")
        # Reject both an explicitly closed opportunity and one whose deadline
        # has lapsed (the nightly job may not have flipped it in the DB yet).
        if opportunity.open_status != "open" or deadline_has_passed(opportunity.deadline):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "This opportunity is no longer accepting applications.")

        form_data = await request.form()
        answers: dict = {}
        for field in opportunity.application_form:
            field_id = field["id"]
            if field["type"] == "file":
                upload = form_data.get(field_id)
                if upload is None or not hasattr(upload, "filename") or not upload.filename:
                    if field.get("required"):
                        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Missing required field: {field['label']}")
                    continue
                filename = upload.filename
                extension = Path(filename).suffix.lower()
                mime_type = _ALLOWED_APPLICATION_FILE_TYPES.get(extension)
                if mime_type is None:
                    raise HTTPException(
                        status.HTTP_400_BAD_REQUEST,
                        f"{field['label']}: only PDF, DOC, DOCX, JPEG, and PNG files are accepted.",
                    )
                data = await upload.read()
                max_bytes = settings.max_upload_size_mb * 1024 * 1024
                if len(data) > max_bytes:
                    raise HTTPException(
                        status.HTTP_400_BAD_REQUEST, f"{field['label']}: file exceeds the {settings.max_upload_size_mb}MB limit."
                    )
                object_key = f"opportunities/{opportunity_id}/applications/{uuid.uuid4()}{extension}"
                storage.upload_bytes(object_key, data, mime_type)
                media = Media(
                    bucket=settings.minio_bucket, object_key=object_key,
                    original_filename=filename, mime_type=mime_type, size_bytes=len(data),
                )
                db.add(media)
                db.flush()
                answers[field_id] = {"media_id": str(media.id), "filename": filename}
            elif field["type"] == "checkbox":
                values = [v for v in form_data.getlist(field_id) if isinstance(v, str)]
                if field.get("required") and not values:
                    raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Missing required field: {field['label']}")
                answers[field_id] = values
            else:
                raw = form_data.get(field_id)
                value = raw if isinstance(raw, str) else None
                if field.get("required") and not value:
                    raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Missing required field: {field['label']}")
                answers[field_id] = value

        db.add(OpportunityApplication(opportunity_id=opportunity_id, answers=answers))
        db.commit()
        return OpportunityApplicationAck(message="Application submitted.")

    @router.get("/{opportunity_id}/applications", response_model=list[OpportunityApplicationOut])
    def list_opportunity_applications(
        opportunity_id: uuid.UUID,
        db: Session = Depends(get_db),
        _: User = Depends(require_role("lab_head")),
    ) -> list[OpportunityApplicationOut]:
        applications = list(
            db.execute(
                select(OpportunityApplication)
                .where(OpportunityApplication.opportunity_id == opportunity_id)
                .order_by(OpportunityApplication.created_at.desc())
            ).scalars()
        )
        return [
            OpportunityApplicationOut(
                id=a.id,
                opportunity_id=a.opportunity_id,
                answers=_resolve_answers(a.answers, db),
                reviewed=a.reviewed,
                created_at=a.created_at,
            )
            for a in applications
        ]


router = build_approval_router(
    prefix="/opportunities",
    tags=["opportunities"],
    model=Opportunity,
    create_schema=OpportunityCreate,
    update_schema=OpportunityUpdate,
    out_schema=OpportunityOut,
    not_found_message="Opportunity not found.",
    conflict_message="An equivalent record already exists.",
    pre_id_routes=_register_pre_id_routes,
)


@router.patch("/applications/{application_id}", response_model=OpportunityApplicationOut)
def update_application_review(
    application_id: uuid.UUID,
    payload: OpportunityApplicationReviewUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> OpportunityApplicationOut:
    application = db.get(OpportunityApplication, application_id)
    if application is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found.")
    application.reviewed = payload.reviewed
    db.commit()
    db.refresh(application)
    return OpportunityApplicationOut(
        id=application.id,
        opportunity_id=application.opportunity_id,
        answers=_resolve_answers(application.answers, db),
        reviewed=application.reviewed,
        created_at=application.created_at,
    )


@router.delete("/applications/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(
    application_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> None:
    application = db.get(OpportunityApplication, application_id)
    if application is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found.")
    db.delete(application)
    db.commit()
