import uuid

from pydantic import BaseModel, ConfigDict


class ResearchAxisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    title: str
    short_title: str | None
    description: str | None
    keywords: list[str]
    accent: str | None
