from pydantic import BaseModel, EmailStr, field_validator


class NewsletterSubscribeRequest(BaseModel):
    email: EmailStr
    # Honeypot — real browsers leave it empty; bots that fill every field
    # trip it and get a 200 with nothing actually stored (see the router).
    website: str | None = None


class NewsletterSubscribeResponse(BaseModel):
    # 'subscribed' — a new row was created and a welcome email sent.
    # 'already_subscribed' — this email was already on the list; nothing sent.
    status: str
    message: str


class NewsletterUnsubscribeRequest(BaseModel):
    token: str

    @field_validator("token")
    @classmethod
    def _non_empty(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Missing unsubscribe token.")
        return value


class NewsletterUnsubscribeResponse(BaseModel):
    message: str
