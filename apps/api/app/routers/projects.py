import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import case, or_, select
from sqlalchemy.orm import Session

from .. import media_helpers, storage
from ..approval_workflow import build_approval_router
from ..config import settings
from ..deps import get_db, require_role
from ..models import Media, Member, Project, ProjectDeliverable, Publication, PublicationAuthor, User, project_members_table, project_publications_table
from ..schemas_projects import (
    ProjectCreate,
    ProjectDeliverableOut,
    ProjectImageFromUrl,
    ProjectImageOut,
    ProjectMembersUpdate,
    ProjectOut,
    ProjectPublicationLink,
    ProjectUpdate,
)

_ALLOWED_DELIVERABLE_TYPES = {".pdf": "application/pdf"}
_DELIVERABLE_DOC_TYPES = {"report", "poster", "presentation", "other"}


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


def _register_pre_id_routes(router: APIRouter) -> None:
    @router.get("/slug/{slug}", response_model=ProjectOut)
    def get_project_by_slug(slug: str, db: Session = Depends(get_db)) -> Project:
        project = db.execute(
            select(Project).where(Project.slug == slug, Project.status == "confirmed")
        ).scalar_one_or_none()
        if project is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found.")
        return project

    @router.post("/image", response_model=ProjectImageOut, status_code=status.HTTP_201_CREATED)
    def upload_project_image(
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head")),
        file: UploadFile = File(...),
    ) -> ProjectImageOut:
        """Uploads a cover image, ready to attach via image_media_id on
        ProjectCreate/Update — mirrors POST /news/image."""
        media = media_helpers.save_image_upload(
            file, key_prefix="projects/covers", uploaded_by=current_user.id, db=db
        )
        return ProjectImageOut(image_media_id=media.id, image_url=storage.presigned_get_url(media.object_key))

    @router.post("/image-from-url", response_model=ProjectImageOut, status_code=status.HTTP_201_CREATED)
    def fetch_project_image(
        payload: ProjectImageFromUrl,
        db: Session = Depends(get_db),
        current_user: User = Depends(require_role("lab_head")),
    ) -> ProjectImageOut:
        """Downloads a cover image from a public http(s) URL (SSRF-guarded,
        see app/media_helpers.py) — same result as POST /projects/image."""
        media = media_helpers.save_image_from_url(
            payload.url, key_prefix="projects/covers", uploaded_by=current_user.id, db=db
        )
        return ProjectImageOut(image_media_id=media.id, image_url=storage.presigned_get_url(media.object_key))


def _register_list_route(router: APIRouter) -> None:
    @router.get("", response_model=list[ProjectOut])
    def list_projects(
        db: Session = Depends(get_db),
        status_: str | None = Query(default=None, alias="status"),
        axis_id: uuid.UUID | None = None,
        category: str | None = None,
        member_id: uuid.UUID | None = None,
        year: int | None = None,
        search: str | None = None,
    ) -> list[Project]:
        stmt = select(Project).where(Project.status == "confirmed")
        if status_:
            stmt = stmt.where(Project.project_status == status_)
        if axis_id:
            stmt = stmt.where(Project.axis_id == axis_id)
        if category:
            stmt = stmt.where(Project.category == category)
        if year:
            stmt = stmt.where(
                Project.start_year.is_not(None),
                Project.start_year <= year,
                or_(Project.end_year.is_(None), Project.end_year >= year),
            )
        if member_id:
            stmt = stmt.where(
                or_(
                    Project.coordinator_member_id == member_id,
                    Project.id.in_(
                        select(project_members_table.c.project_id).where(
                            project_members_table.c.member_id == member_id
                        )
                    ),
                )
            )
        if search:
            pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Project.title.ilike(pattern),
                    Project.summary.ilike(pattern),
                    Project.description.ilike(pattern),
                )
            )
        # "Active" (ongoing) first, then upcoming, then completed — the
        # spec's two-status "actives first" rule, extended to this model's
        # third (upcoming) status; within each group, newest start year first.
        stmt = stmt.order_by(
            case(
                (Project.project_status == "ongoing", 0),
                (Project.project_status == "upcoming", 1),
                else_=2,
            ),
            Project.start_year.desc().nulls_last(),
        )
        return list(db.execute(stmt).scalars())


router = build_approval_router(
    prefix="/projects",
    tags=["projects"],
    model=Project,
    create_schema=ProjectCreate,
    update_schema=ProjectUpdate,
    out_schema=ProjectOut,
    not_found_message="Project not found.",
    conflict_message="A project with this slug or code already exists.",
    pre_id_routes=_register_pre_id_routes,
    custom_list_route=_register_list_route,
)


@router.put("/{project_id}/members", response_model=ProjectOut)
def set_project_members(
    project_id: uuid.UUID,
    payload: ProjectMembersUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> Project:
    """Table 13: "Add/remove any team member" is Head-of-Lab-only, direct
    write, no approval workflow — same shape as members.py's set_member_axes."""
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found.")

    members = db.execute(select(Member).where(Member.id.in_(payload.member_ids))).scalars().all()
    found_ids = {m.id for m in members}
    missing = set(payload.member_ids) - found_ids
    if missing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown member id(s): {', '.join(str(i) for i in missing)}")

    project.members = list(members)
    db.commit()
    db.refresh(project)
    return project


@router.post("/{project_id}/deliverables", response_model=ProjectDeliverableOut, status_code=status.HTTP_201_CREATED)
def upload_project_deliverable(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head")),
    file: UploadFile = File(...),
    title: str = Form(...),
    doc_type: str = Form(...),
) -> ProjectDeliverable:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found.")
    if doc_type not in _DELIVERABLE_DOC_TYPES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid document type.")

    filename = file.filename or "deliverable.pdf"
    extension = Path(filename).suffix.lower()
    mime_type = _ALLOWED_DELIVERABLE_TYPES.get(extension)
    if mime_type is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only PDF files are accepted.")

    data = file.file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"File exceeds the {settings.max_upload_size_mb}MB limit.")

    object_key = f"projects/{project_id}/deliverables/{uuid.uuid4()}{extension}"
    media = _save_media(object_key=object_key, data=data, mime_type=mime_type, filename=filename, uploaded_by=current_user.id, db=db)

    deliverable = ProjectDeliverable(project_id=project_id, media_id=media.id, title=title, doc_type=doc_type)
    db.add(deliverable)
    db.commit()
    db.refresh(deliverable)
    return deliverable


@router.delete("/deliverables/{deliverable_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project_deliverable(
    deliverable_id: uuid.UUID,
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> None:
    deliverable = db.get(ProjectDeliverable, deliverable_id)
    if deliverable is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deliverable not found.")
    media = db.get(Media, deliverable.media_id)
    db.delete(deliverable)
    db.flush()
    if media is not None:
        # Best-effort — a storage hiccup must never block the row delete.
        # See publications.py's _delete_publication_media for the same
        # order-of-operations reasoning (delete the row referencing Media
        # before Media itself).
        try:
            storage.delete_object(media.object_key)
        except Exception:
            pass
        db.delete(media)
    db.commit()


def _get_own_member(db: Session, current_user: User) -> Member | None:
    return db.execute(select(Member).where(Member.user_id == current_user.id)).scalar_one_or_none()


def _is_project_team_member(project: Project, member_id: uuid.UUID) -> bool:
    return member_id == project.coordinator_member_id or any(m.id == member_id for m in project.members)


def _is_publication_author(db: Session, publication_id: uuid.UUID, member_id: uuid.UUID) -> bool:
    return db.execute(
        select(PublicationAuthor.id).where(
            PublicationAuthor.publication_id == publication_id,
            PublicationAuthor.is_internal.is_(True),
            PublicationAuthor.member_id == member_id,
        )
    ).scalar_one_or_none() is not None


@router.post("/{project_id}/publications", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def link_project_publication(
    project_id: uuid.UUID,
    payload: ProjectPublicationLink,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
) -> Project:
    """Table 12: "Associated Publications ... linked manually by Users or
    Head of Lab." A lab_head may link any publication to any project; a
    member ("User") may only link a publication they're an author of, to a
    project they're the coordinator or a team member of."""
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found.")
    publication = db.get(Publication, payload.publication_id)
    if publication is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Publication not found.")

    linked_by_member_id = None
    if current_user.role != "lab_head":
        member = _get_own_member(db, current_user)
        if member is None:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You don't have a member profile.")
        if not (_is_project_team_member(project, member.id) and _is_publication_author(db, publication.id, member.id)):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "You can only link your own publications to a project you're part of.",
            )
        linked_by_member_id = member.id

    already_linked = db.execute(
        select(project_publications_table.c.project_id).where(
            project_publications_table.c.project_id == project_id,
            project_publications_table.c.publication_id == publication.id,
        )
    ).scalar_one_or_none()
    if already_linked is None:
        db.execute(
            project_publications_table.insert().values(
                project_id=project_id, publication_id=publication.id, linked_by_member_id=linked_by_member_id,
            )
        )
        db.commit()
    db.refresh(project)
    return project


@router.delete("/{project_id}/publications/{publication_id}", response_model=ProjectOut)
def unlink_project_publication(
    project_id: uuid.UUID,
    publication_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("lab_head", "member")),
) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found.")

    link_row = db.execute(
        select(project_publications_table).where(
            project_publications_table.c.project_id == project_id,
            project_publications_table.c.publication_id == publication_id,
        )
    ).one_or_none()
    if link_row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This publication isn't linked to this project.")

    if current_user.role != "lab_head":
        member = _get_own_member(db, current_user)
        if member is None or link_row.linked_by_member_id != member.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only remove links you created yourself.")

    db.execute(
        project_publications_table.delete().where(
            project_publications_table.c.project_id == project_id,
            project_publications_table.c.publication_id == publication_id,
        )
    )
    db.commit()
    db.refresh(project)
    return project
