import secrets

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import settings
from ..deps import get_db
from ..email import send_newsletter_unsubscribe_confirmation_email, send_newsletter_welcome_email
from ..models import NewsletterSubscriber
from ..rate_limit import SlidingWindowLimiter, enforce
from ..schemas_newsletter import (
    NewsletterSubscribeRequest,
    NewsletterSubscribeResponse,
    NewsletterUnsubscribeRequest,
    NewsletterUnsubscribeResponse,
)

router = APIRouter(prefix="/newsletter", tags=["newsletter"])

_subscribe_limiter = SlidingWindowLimiter(max_calls=5, window_seconds=60)

_ALREADY = NewsletterSubscribeResponse(
    status="already_subscribed",
    message="You're already subscribed — check your inbox for our weekly update.",
)


def _unsubscribe_url(token: str) -> str:
    return f"{settings.frontend_base_url.rstrip('/')}/newsletter/unsubscribe?token={token}"


@router.post("/subscribe", response_model=NewsletterSubscribeResponse)
def subscribe(
    payload: NewsletterSubscribeRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> NewsletterSubscribeResponse:
    """Public, single opt-in: create the row and send a welcome email straight
    away. Idempotent — a second subscribe of the same address is a no-op.
    Silently accepts (without storing) submissions that fill the honeypot."""
    enforce(_subscribe_limiter, request)
    if payload.website:
        return _ALREADY  # honeypot tripped — look successful, do nothing

    email = payload.email.strip().lower()
    existing = db.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.email == email)
    ).scalar_one_or_none()
    if existing is not None:
        return _ALREADY

    subscriber = NewsletterSubscriber(email=email, unsubscribe_token=secrets.token_urlsafe(32))
    db.add(subscriber)
    try:
        db.commit()
    except IntegrityError:  # raced another subscribe for the same email
        db.rollback()
        return _ALREADY
    db.refresh(subscriber)

    try:
        send_newsletter_welcome_email(email, _unsubscribe_url(subscriber.unsubscribe_token))
    except Exception as exc:  # noqa: BLE001 — they're subscribed; the welcome mail is best-effort
        print(f"[newsletter] welcome email to {email} failed: {exc}")

    return NewsletterSubscribeResponse(
        status="subscribed",
        message="You're subscribed. Check your inbox for a welcome email.",
    )


@router.post("/unsubscribe", response_model=NewsletterUnsubscribeResponse)
def unsubscribe(
    payload: NewsletterUnsubscribeRequest,
    db: Session = Depends(get_db),
) -> NewsletterUnsubscribeResponse:
    """Public one-click unsubscribe — deletes the row outright. Always returns
    200 (an unknown/expired token is treated as already-unsubscribed) so the
    endpoint can't be used to probe which addresses are on the list."""
    subscriber = db.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.unsubscribe_token == payload.token)
    ).scalar_one_or_none()

    if subscriber is not None:
        email = subscriber.email
        db.delete(subscriber)
        db.commit()
        try:
            send_newsletter_unsubscribe_confirmation_email(email)
        except Exception as exc:  # noqa: BLE001 — best-effort courtesy email
            print(f"[newsletter] unsubscribe confirmation to {email} failed: {exc}")

    return NewsletterUnsubscribeResponse(
        message="You've been unsubscribed. You won't receive any more emails from us.",
    )
