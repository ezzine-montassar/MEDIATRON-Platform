import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# Minimal member shape embedded in ProjectOut.members / NewsOut.members —
# enough to link to the member's profile without pulling in their whole record.
class MemberBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str | None
    first_name: str
    last_name: str


class MemberCreate(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    national_id: str | None = None
    passport_number: str | None = None
    nationality: str | None = None
    birth_date: date | None = None
    gender: str | None = None
    phone: str | None = None
    grade: str | None = None
    category: str | None = None
    institution: str | None = None
    death_date: date | None = None
    specialty: str | None = None
    diploma: str | None = None
    diploma_date: date | None = None
    joined_year: int | None = None
    title: str | None = None
    bio: str | None = None
    research_interests: list[str] = []
    photo_media_id: uuid.UUID | None = None
    # Non-destructive photo framing — see Member model. 50/50/1 = plain cover.
    photo_position_x: float = Field(default=50, ge=0, le=100)
    photo_position_y: float = Field(default=50, ge=0, le=100)
    photo_zoom: float = Field(default=1, ge=1, le=3)
    google_scholar_url: str | None = None
    linkedin_url: str | None = None
    orcid: str | None = None
    social_links: dict[str, str] = {}
    scopus_author_id: str | None = None
    scopus_document_count: int | None = None
    thesis_title: str | None = None
    thesis_director_name: str | None = None
    thesis_co_director_name: str | None = None
    thesis_first_enrollment_year: int | None = None
    thesis_is_cotutelle: bool = False
    thesis_defense_date: date | None = None


class MemberUpdate(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    email: EmailStr | None = None
    national_id: str | None = None
    passport_number: str | None = None
    nationality: str | None = None
    birth_date: date | None = None
    gender: str | None = None
    phone: str | None = None
    grade: str | None = None
    category: str | None = None
    institution: str | None = None
    specialty: str | None = None
    diploma: str | None = None
    diploma_date: date | None = None
    joined_year: int | None = None
    member_status: str | None = None
    death_date: date | None = None
    title: str | None = None
    bio: str | None = None
    research_interests: list[str] | None = None
    photo_media_id: uuid.UUID | None = None
    photo_position_x: float | None = Field(default=None, ge=0, le=100)
    photo_position_y: float | None = Field(default=None, ge=0, le=100)
    photo_zoom: float | None = Field(default=None, ge=1, le=3)
    google_scholar_url: str | None = None
    linkedin_url: str | None = None
    orcid: str | None = None
    social_links: dict[str, str] | None = None
    scopus_author_id: str | None = None
    scopus_document_count: int | None = None
    thesis_title: str | None = None
    thesis_director_name: str | None = None
    thesis_co_director_name: str | None = None
    thesis_first_enrollment_year: int | None = None
    thesis_is_cotutelle: bool | None = None
    thesis_defense_date: date | None = None


class MemberAxesUpdate(BaseModel):
    axis_ids: list[uuid.UUID]


# Fields a member may change on their own profile, from their dashboard —
# deliberately a much smaller set than MemberUpdate: identity/HR fields
# (national_id, category, institution, is_active...) stay admin/lab_head-only.
# Unlike the rest of the platform's approval workflow, these publish
# instantly — it's the member's own personal info, not lab-curated content.
class MemberSelfUpdate(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    title: str | None = None
    bio: str | None = None
    joined_year: int | None = None
    research_interests: list[str] | None = None
    photo_media_id: uuid.UUID | None = None
    photo_position_x: float | None = Field(default=None, ge=0, le=100)
    photo_position_y: float | None = Field(default=None, ge=0, le=100)
    photo_zoom: float | None = Field(default=None, ge=1, le=3)
    google_scholar_url: str | None = None
    linkedin_url: str | None = None
    orcid: str | None = None
    social_links: dict[str, str] | None = None
    scopus_author_id: str | None = None
    # Table 8: "Edit own PhD thesis information" is a User-level permission —
    # meaningful only when category == 'phd_student', but not enforced here
    # (same permissive style as the rest of this schema; a non-PhD member
    # setting these just leaves them unused on their public profile).
    thesis_title: str | None = None
    thesis_director_name: str | None = None
    thesis_co_director_name: str | None = None
    thesis_first_enrollment_year: int | None = None
    thesis_is_cotutelle: bool | None = None
    thesis_defense_date: date | None = None


class MemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str | None
    first_name: str
    last_name: str
    email: str
    national_id: str | None
    passport_number: str | None
    nationality: str | None
    birth_date: date | None
    gender: str | None
    phone: str | None
    grade: str | None
    category: str | None
    institution: str | None
    specialty: str | None
    diploma: str | None
    diploma_date: date | None
    joined_year: int | None
    member_status: str
    death_date: date | None
    title: str | None
    bio: str | None
    research_interests: list[str]
    photo_media_id: uuid.UUID | None
    photo_url: str | None = None
    photo_position_x: float
    photo_position_y: float
    photo_zoom: float
    axis_ids: list[uuid.UUID] = []
    google_scholar_url: str | None
    linkedin_url: str | None
    orcid: str | None
    social_links: dict[str, str]
    scopus_author_id: str | None
    scopus_document_count: int | None
    thesis_title: str | None
    thesis_director_name: str | None
    thesis_co_director_name: str | None
    thesis_first_enrollment_year: int | None
    thesis_is_cotutelle: bool
    thesis_defense_date: date | None
    status: str
    pending_data: dict | None
    created_at: datetime
    updated_at: datetime


class RoleUpdate(BaseModel):
    role: str


class CreateAccountRequest(BaseModel):
    password: str
    role: str = "member"


class AccountStatusUpdate(BaseModel):
    is_active: bool


class AccountStatusOut(BaseModel):
    member_id: uuid.UUID
    has_account: bool
    role: str | None
    is_active: bool | None = None


class MemberPhotoOut(BaseModel):
    """Response for POST /members/photo — an already-uploaded image, ready to
    pass into MemberCreate/Update/SelfUpdate as photo_media_id."""

    photo_media_id: uuid.UUID
    photo_url: str
