"""Generic CRUD + admin/lab_head approval-workflow router factory.

Every admin-manageable resource (members, projects, events, ...) shares the
same `status` / `pending_data` / `initiated_by` / `initiated_role` /
`reviewed_by` / `reviewed_at` columns and the same business rules: admin
proposes (pending_add / pending_update / pending_delete), the lab head
approves/rejects or edits directly. This was written out by hand once for
`members`, found to need three bug fixes, then extracted here so every
other resource gets those fixes for free instead of
re-introducing them.

Route registration order matters: `/pending` and any resource-specific
"pre-id" routes (e.g. `/slug/{slug}`) must be registered before the generic
`/{item_id}` route, or FastAPI/Starlette will try to parse the literal
segment as the id first and fail. Use `pre_id_routes` for that.
"""

import uuid
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any, TypeVar

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .deps import get_db, require_role
from .models import User

PENDING_STATUSES = ("pending_add", "pending_update", "pending_delete")

ModelT = TypeVar("ModelT")


def build_approval_router(
    *,
    prefix: str,
    tags: list[str],
    model: type[ModelT],
    create_schema: type[BaseModel],
    update_schema: type[BaseModel],
    out_schema: type[BaseModel],
    not_found_message: str = "Not found.",
    conflict_message: str = "An equivalent record already exists.",
    pre_id_routes: Callable[[APIRouter], None] | None = None,
    writer_roles: tuple[str, ...] = ("lab_head",),
    proposer_roles: tuple[str, ...] = (),
    notify_pending: Callable[[Session, Any, str], None] | None = None,
    public_statuses: tuple[str, ...] = ("confirmed",),
    custom_list_route: Callable[[APIRouter], None] | None = None,
) -> APIRouter:
    router = APIRouter(prefix=prefix, tags=tags)

    # `writer_roles` write directly (their changes land `confirmed`);
    # `proposer_roles` may call the same write routes but their changes are
    # parked as pending_* for a writer to approve/reject. Guards admit both;
    # the per-route bodies branch on `current_user.role in writer_roles`.
    all_write_roles = (*writer_roles, *proposer_roles)

    def _notify(db: Session, item: Any, action: str) -> None:
        """Fire the optional pending-review hook without ever letting a
        notification failure break the write that just succeeded."""
        if notify_pending is None:
            return
        try:
            notify_pending(db, item, action)
        except Exception as exc:  # noqa: BLE001 — best-effort, mirrors routers/contact.py
            print(f"[approval_workflow] {prefix} notify_pending failed: {exc}")

    def _get_or_404(db: Session, item_id: uuid.UUID) -> Any:
        item = db.get(model, item_id)
        if item is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, not_found_message)
        return item

    if custom_list_route is not None:
        # Resource needs its own filtering/sorting (e.g. projects.py's
        # axis/funding/member/year/search params) — it registers GET ""
        # itself instead of the generic one below. Must be an if/else, not
        # both: FastAPI/Starlette matches routes in registration order, so a
        # second GET "" registered afterwards would just be dead code.
        custom_list_route(router)
    else:
        @router.get("", response_model=list[out_schema])
        def list_confirmed(db: Session = Depends(get_db)) -> list[Any]:
            # `public_statuses` is just ("confirmed",) for every resource
            # except events/news, which also keeps a `pending_delete` item
            # visible until the lab head actually approves its removal.
            return list(db.execute(select(model).where(model.status.in_(public_statuses))).scalars())

    @router.get("/pending", response_model=list[out_schema])
    def list_pending(
        db: Session = Depends(get_db),
        _: User = Depends(require_role(*all_write_roles)),
    ) -> list[Any]:
        return list(db.execute(select(model).where(model.status.in_(PENDING_STATUSES))).scalars())

    if pre_id_routes is not None:
        pre_id_routes(router)

    @router.get("/{item_id}", response_model=out_schema)
    def get_one(item_id: uuid.UUID, db: Session = Depends(get_db)) -> Any:
        item = _get_or_404(db, item_id)
        if item.status not in public_statuses:
            raise HTTPException(status.HTTP_404_NOT_FOUND, not_found_message)
        return item

    @router.post("", response_model=out_schema, status_code=status.HTTP_201_CREATED)
    def create(
        payload: create_schema,  # type: ignore[valid-type]
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role(*all_write_roles)),
    ) -> Any:
        is_direct_writer = current_user.role in writer_roles
        item = model(
            **payload.model_dump(),
            status="confirmed" if is_direct_writer else "pending_add",
            initiated_by=current_user.id,
            initiated_role=current_user.role,
            reviewed_by=current_user.id if is_direct_writer else None,
            reviewed_at=datetime.now(timezone.utc) if is_direct_writer else None,
        )
        db.add(item)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT, conflict_message)
        db.refresh(item)
        if not is_direct_writer:
            _notify(db, item, "pending_add")
        return item

    @router.patch("/{item_id}", response_model=out_schema)
    def update(
        item_id: uuid.UUID,
        payload: update_schema,  # type: ignore[valid-type]
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role(*all_write_roles)),
    ) -> Any:
        item = _get_or_404(db, item_id)
        changes = payload.model_dump(exclude_unset=True)

        if current_user.role in writer_roles:
            if item.status in PENDING_STATUSES:
                raise HTTPException(
                    status.HTTP_409_CONFLICT,
                    "A change is already pending — handle it first (approve/reject).",
                )
            for field, value in changes.items():
                setattr(item, field, value)
            item.reviewed_by = current_user.id
            item.reviewed_at = datetime.now(timezone.utc)
        else:
            if item.status != "confirmed":
                raise HTTPException(
                    status.HTTP_409_CONFLICT,
                    "A change is already pending review by the lab head.",
                )
            item.status = "pending_update"
            # JSONB can't hold date/UUID objects — stringify them here; the
            # ORM coerces the strings back on approve (setattr below).
            item.pending_data = {
                k: (
                    v.isoformat()
                    if hasattr(v, "isoformat")
                    else str(v)
                    if isinstance(v, uuid.UUID)
                    else v
                )
                for k, v in changes.items()
            }
            item.initiated_by = current_user.id
            item.initiated_role = current_user.role

        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT, conflict_message)
        db.refresh(item)
        if current_user.role not in writer_roles:
            _notify(db, item, "pending_update")
        return item

    @router.delete("/{item_id}", response_model=out_schema | None)
    def delete(
        item_id: uuid.UUID,
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role(*all_write_roles)),
    ) -> Any | None:
        item = _get_or_404(db, item_id)

        if current_user.role in writer_roles:
            if item.status in PENDING_STATUSES:
                raise HTTPException(status.HTTP_409_CONFLICT, "A change is already pending.")
            db.delete(item)
            db.commit()
            return None

        # Proposer (e.g. admin): may delete their own not-yet-approved
        # submission outright — it was never published — but a writer-confirmed
        # item can only be *requested* for removal.
        if item.status == "pending_add":
            db.delete(item)
            db.commit()
            return None
        if item.status in PENDING_STATUSES:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "A change is already pending review by the lab head.",
            )
        item.status = "pending_delete"
        item.initiated_by = current_user.id
        item.initiated_role = current_user.role
        db.commit()
        db.refresh(item)
        _notify(db, item, "pending_delete")
        return item

    @router.post("/{item_id}/approve", response_model=out_schema | None)
    def approve(
        item_id: uuid.UUID,
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head")),
    ) -> Any | None:
        item = _get_or_404(db, item_id)

        if item.status == "pending_add":
            item.status = "confirmed"
        elif item.status == "pending_update":
            for field, value in (item.pending_data or {}).items():
                setattr(item, field, value)
            item.status = "confirmed"
            item.pending_data = None
        elif item.status == "pending_delete":
            db.delete(item)
            db.commit()
            return None
        else:
            raise HTTPException(status.HTTP_409_CONFLICT, "Nothing pending for this record.")

        item.reviewed_by = current_user.id
        item.reviewed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(item)
        return item

    @router.post("/{item_id}/reject", response_model=out_schema | None)
    def reject(
        item_id: uuid.UUID,
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head")),
    ) -> Any | None:
        item = _get_or_404(db, item_id)

        if item.status == "pending_add":
            db.delete(item)
            db.commit()
            return None
        elif item.status in ("pending_update", "pending_delete"):
            item.status = "confirmed"
            item.pending_data = None
        else:
            raise HTTPException(status.HTTP_409_CONFLICT, "Nothing pending for this record.")

        item.reviewed_by = current_user.id
        item.reviewed_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(item)
        return item

    return router
