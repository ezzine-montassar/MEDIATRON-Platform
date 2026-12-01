import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import storage
from ..approval_workflow import build_approval_router
from ..config import settings
from ..deps import get_current_user, get_db, require_role
from ..models import Media, Member, ResearchAxis, User
from ..schemas_members import (
    AccountStatusOut,
    AccountStatusUpdate,
    CreateAccountRequest,
    MemberAxesUpdate,
    MemberCreate,
    MemberOut,
    MemberPhotoOut,
    MemberSelfUpdate,
    MemberUpdate,
    RoleUpdate,
)
from ..security import hash_password

_ALLOWED_PHOTO_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def _get_own_member(db: Session, current_user: User) -> Member:
    member = db.execute(select(Member).where(Member.user_id == current_user.id)).scalar_one_or_none()
    if member is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "You don't have a member profile.")
    return member


def _register_pre_id_routes(router: APIRouter) -> None:
    # Registered ahead of the generic GET/PATCH /{item_id} below — otherwise
    # "me" would be parsed as a member id and 422 before reaching these.
    @router.get("/me", response_model=MemberOut)
    def get_own_member(
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user),
    ) -> Member:
        return _get_own_member(db, current_user)

    @router.patch("/me", response_model=MemberOut)
    def update_own_member(
        payload: MemberSelfUpdate,
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user),
    ) -> Member:
        # Personal profile info (bio, socials, research interests...) —
        # unlike every other resource on this platform, this publishes
        # instantly with no lab-head review: it's the member's own info, not
        # lab-curated content.
        member = _get_own_member(db, current_user)
        changes = payload.model_dump(exclude_unset=True)
        if changes.get("photo_media_id") is not None:
            photo = db.get(Media, changes["photo_media_id"])
            if photo is None:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Photo not found.")
            if photo.uploaded_by != current_user.id:
                raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only use a photo you uploaded yourself.")
        for field, value in changes.items():
            setattr(member, field, value)
        db.commit()
        db.refresh(member)
        return member

    @router.post("/photo", response_model=MemberPhotoOut, status_code=status.HTTP_201_CREATED)
    def upload_member_photo(
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user),
        file: UploadFile = File(...),
    ) -> MemberPhotoOut:
        """Uploads a profile photo, ready to attach via photo_media_id on
        MemberCreate/Update/SelfUpdate — mirrors
        POST /publications/attachments's upload-then-attach shape."""
        filename = file.filename or "photo"
        extension = Path(filename).suffix.lower()
        mime_type = _ALLOWED_PHOTO_TYPES.get(extension)
        if mime_type is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only JPEG, PNG, and WEBP images are accepted.")

        data = file.file.read()
        max_bytes = settings.max_photo_size_mb * 1024 * 1024
        if len(data) > max_bytes:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Image exceeds the {settings.max_photo_size_mb}MB limit.")

        object_key = f"members/{uuid.uuid4()}/photo{extension}"
        storage.upload_bytes(object_key, data, mime_type)
        media = Media(
            bucket=settings.minio_bucket, object_key=object_key,
            original_filename=filename, mime_type=mime_type,
            size_bytes=len(data), uploaded_by=current_user.id,
        )
        db.add(media)
        db.commit()
        db.refresh(media)

        return MemberPhotoOut(photo_media_id=media.id, photo_url=storage.presigned_get_url(object_key))

    @router.get("/slug/{slug}", response_model=MemberOut)
    def get_member_by_slug(slug: str, db: Session = Depends(get_db)) -> Member:
        member = db.execute(
            select(Member).where(Member.slug == slug, Member.status == "confirmed")
        ).scalar_one_or_none()
        if member is None:
            # The member listing links by `member.slug ?? member.id` (see
            # toDisplayMember) — fall back to an id lookup for any member
            # that still doesn't have a slug, so the link never 404s.
            try:
                member_id = uuid.UUID(slug)
            except ValueError:
                member_id = None
            if member_id is not None:
                member = db.execute(
                    select(Member).where(Member.id == member_id, Member.status == "confirmed")
                ).scalar_one_or_none()
        if member is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found.")
        return member

    @router.get("/account-status", response_model=list[AccountStatusOut])
    def list_account_status(
        db: Session = Depends(get_db),
        _: User = Depends(require_role("admin", "lab_head")),
    ) -> list[dict]:
        rows = db.execute(
            select(Member.id, User.role, User.is_active).outerjoin(User, Member.user_id == User.id)
        ).all()
        return [
            {"member_id": row[0], "has_account": row[1] is not None, "role": row[1], "is_active": row[2]}
            for row in rows
        ]


router = build_approval_router(
    prefix="/members",
    tags=["members"],
    model=Member,
    create_schema=MemberCreate,
    update_schema=MemberUpdate,
    out_schema=MemberOut,
    not_found_message="Member not found.",
    conflict_message="A member with this email already exists.",
    pre_id_routes=_register_pre_id_routes,
)


@router.patch("/{member_id}/role", response_model=MemberOut)
def update_member_role(
    member_id: uuid.UUID,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
) -> Member:
    # Spec Table 1/2: Head of Lab is "Assigned to a User by Admin" and
    # "Assign Head of Lab role" is Admin-exclusive — a sitting Lab Head can no
    # longer appoint a successor. Admin accounts are never assigned through
    # this endpoint at all: Table 1 has Admin "Seeded at deployment" (see
    # main.py's startup bootstrap), never granted in-app.
    if payload.role not in ("member", "lab_head"):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Only the 'member' and 'lab_head' roles can be assigned here.",
        )
    member = db.get(Member, member_id)
    if member is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found.")
    if member.user_id is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This member doesn't have a user account yet.")

    user = db.get(User, member.user_id)

    if payload.role == "lab_head":
        # Only full Professors are eligible to head the laboratory. The
        # admin's appointment screen already lists professors only; this
        # backs that rule up so a non-professor can't slip through via a
        # direct API call.
        if member.category != "professor":
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Only a member with the 'professor' category can be appointed Head of Laboratory.",
            )
        if user.id == current_user.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You cannot appoint yourself Head of Laboratory.")
        previous_heads = db.execute(
            select(User).where(User.role == "lab_head", User.id != user.id)
        ).scalars()
        for previous_head in previous_heads:
            previous_head.role = "member"

    user.role = payload.role
    db.commit()
    db.refresh(member)
    return member


@router.put("/{member_id}/axes", response_model=MemberOut)
def set_member_axes(
    member_id: uuid.UUID,
    payload: MemberAxesUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> Member:
    """Table 8: "Edit any member profile" is Head-of-Lab-only, and research
    axis assignment is part of that — direct write, no approval workflow,
    same as role/account-status above."""
    member = db.get(Member, member_id)
    if member is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found.")

    axes = db.execute(select(ResearchAxis).where(ResearchAxis.id.in_(payload.axis_ids))).scalars().all()
    found_ids = {axis.id for axis in axes}
    missing = set(payload.axis_ids) - found_ids
    if missing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown research axis id(s): {', '.join(str(i) for i in missing)}")

    member.research_axes = list(axes)
    db.commit()
    db.refresh(member)
    return member


@router.patch("/{member_id}/account-status", response_model=AccountStatusOut)
def set_member_account_status(
    member_id: uuid.UUID,
    payload: AccountStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> dict:
    """Spec §2.4: "The Head of Lab may also manually activate or deactivate
    any user account at any time through the administration panel." """
    member = db.get(Member, member_id)
    if member is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found.")
    if member.user_id is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This member doesn't have a user account yet.")

    user = db.get(User, member.user_id)
    user.is_active = payload.is_active
    db.commit()
    return {"member_id": member.id, "has_account": True, "role": user.role, "is_active": user.is_active}


@router.post("/{member_id}/create-account", response_model=AccountStatusOut)
def create_member_account(
    member_id: uuid.UUID,
    payload: CreateAccountRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> dict:
    if payload.role != "member":
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Only the 'member' role can be assigned at account creation — "
            "promote to 'admin' or 'lab_head' afterwards via the role-update endpoint.",
        )
    member = db.get(Member, member_id)
    if member is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Member not found.")
    if member.user_id is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This member already has a user account.")

    existing = db.execute(select(User).where(User.email == member.email)).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account already exists with this email.")

    now = datetime.now(timezone.utc)
    user = User(
        email=member.email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        created_at=now,
        updated_at=now,
    )
    db.add(user)
    db.flush()
    member.user_id = user.id
    db.commit()
    return {"member_id": member.id, "has_account": True, "role": user.role}
