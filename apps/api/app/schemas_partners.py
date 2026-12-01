import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class PartnerInstitutionCreate(BaseModel):
    name: str
    logo_media_id: uuid.UUID | None = None
    website_url: str | None = None
    partner_description: str | None = None
    partnership_description: str | None = None
    social_links: dict[str, str] = {}


class PartnerInstitutionUpdate(BaseModel):
    name: str | None = None
    logo_media_id: uuid.UUID | None = None
    website_url: str | None = None
    partner_description: str | None = None
    partnership_description: str | None = None
    social_links: dict[str, str] | None = None


class PartnerInstitutionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    logo_media_id: uuid.UUID | None
    logo_url: str | None
    website_url: str | None
    partner_description: str | None
    partnership_description: str | None
    social_links: dict[str, str]
    status: str
    pending_data: dict | None
    created_at: datetime
    updated_at: datetime


class PartnerLogoOut(BaseModel):
    """Response for POST /partners/logo — an already-uploaded logo, ready to
    pass into PartnerInstitutionCreate/Update as logo_media_id."""

    logo_media_id: uuid.UUID
    logo_url: str
