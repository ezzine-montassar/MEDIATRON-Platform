from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..deps import get_db, require_role
from ..email import send_contact_ack_email, send_contact_notification_email
from ..models import ContactMessage, User
from ..rate_limit import SlidingWindowLimiter, enforce
from ..schemas_contact import ContactMessageAck, ContactMessageOut, ContactMessageRequest

router = APIRouter(prefix="/contact", tags=["contact"])

_contact_limiter = SlidingWindowLimiter(max_calls=5, window_seconds=60)


@router.post("", response_model=ContactMessageAck)
def submit_contact_message(
    payload: ContactMessageRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> ContactMessageAck:
    """Public. Persists the submission first (so it's never lost if SMTP is
    down), then best-effort emails the lab inbox (Reply-To = the visitor) and
    an acknowledgement to the visitor. Silently accepts honeypot hits."""
    enforce(_contact_limiter, request)

    ack = ContactMessageAck(message="Thanks — your message has been sent. We'll get back to you shortly.")
    if payload.website:
        return ack  # honeypot tripped

    name = payload.name.strip()
    email = payload.email.strip()
    subject = payload.subject.strip() if payload.subject else None

    message = ContactMessage(name=name, email=email, subject=subject, message=payload.message.strip())
    db.add(message)
    db.commit()

    try:
        send_contact_notification_email(name=name, from_email=email, subject=subject, message_body=payload.message.strip())
    except Exception as exc:  # noqa: BLE001 — the row is saved; delivery is best-effort
        print(f"[contact] notification email failed: {exc}")
    try:
        send_contact_ack_email(email, name)
    except Exception as exc:  # noqa: BLE001
        print(f"[contact] acknowledgement email to {email} failed: {exc}")

    return ack


@router.get("/messages", response_model=list[ContactMessageOut])
def list_contact_messages(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> list[ContactMessage]:
    """Lab Head only — feeds a future dashboard triage view; no admin UI yet."""
    return list(
        db.execute(select(ContactMessage).order_by(ContactMessage.created_at.desc())).scalars()
    )
