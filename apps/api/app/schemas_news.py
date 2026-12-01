import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from .schemas_members import MemberBriefOut

# Spec Table 15's fixed taxonomy — mirrors News.CATEGORIES in models.py.
NewsCategory = Literal[
    "phd_defense", "award", "open_opportunity", "seminar", "conference", "partnership", "general",
]


class NewsCreate(BaseModel):
    slug: str | None = None
    title: str
    category: NewsCategory = "general"
    news_date: date
    end_date: date | None = None
    excerpt: str | None = None
    content: str | None = None
    tags: list[str] = []
    image_media_id: uuid.UUID | None = None
    document_media_id: uuid.UUID | None = None
    source_url: str | None = None
    source_name: str | None = None


class NewsUpdate(BaseModel):
    slug: str | None = None
    title: str | None = None
    category: NewsCategory | None = None
    news_date: date | None = None
    end_date: date | None = None
    excerpt: str | None = None
    content: str | None = None
    tags: list[str] | None = None
    image_media_id: uuid.UUID | None = None
    document_media_id: uuid.UUID | None = None
    source_url: str | None = None
    source_name: str | None = None


class NewsAttachmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    label: str | None
    url: str
    download_url: str
    original_filename: str


class NewsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str | None
    title: str
    category: NewsCategory
    news_date: date
    end_date: date | None
    excerpt: str | None
    content: str | None
    tags: list[str]
    image_media_id: uuid.UUID | None
    image_url: str | None
    document_media_id: uuid.UUID | None
    document_url: str | None
    document_download_url: str | None
    document_original_filename: str | None
    attachments: list[NewsAttachmentOut] = []
    source_url: str | None
    source_name: str | None
    # Read-only — see News.members in models.py for how this gets populated.
    members: list[MemberBriefOut] = []
    status: str
    pending_data: dict | None
    created_at: datetime
    updated_at: datetime


class NewsImageOut(BaseModel):
    """Response for POST /news/image and /news/image-from-url — an
    already-stored cover image, ready to pass into NewsCreate/NewsUpdate as
    image_media_id."""

    image_media_id: uuid.UUID
    image_url: str


class NewsImageFromUrlRequest(BaseModel):
    """Body for POST /news/image-from-url — a direct link to an image file
    (unlike /news/link-preview, which reads a whole page's og:image)."""

    url: str


class NewsLinkPreviewRequest(BaseModel):
    """Body for POST /news/link-preview."""

    url: str


class NewsLinkPreviewOut(BaseModel):
    """Response for POST /news/link-preview — text suggestions plus any
    image/document that was successfully downloaded and already stored
    (ready to pass straight into NewsCreate/NewsUpdate)."""

    suggested_title: str | None
    suggested_excerpt: str | None
    suggested_source_name: str | None
    image_media_id: uuid.UUID | None
    image_url: str | None
    document_media_id: uuid.UUID | None
    document_url: str | None
    document_original_filename: str | None
