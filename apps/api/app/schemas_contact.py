import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ContactMessageRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: EmailStr
    subject: str | None = Field(default=None, max_length=300)
    message: str = Field(min_length=1, max_length=5000)
    # Honeypot — see NewsletterSubscribeRequest.website.
    website: str | None = None


class ContactMessageAck(BaseModel):
    message: str


class ContactMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    subject: str | None
    message: str
    handled: bool
    created_at: datetime
