import smtplib
from email.message import EmailMessage

from . import email_templates
from .config import settings
from .email_templates import DigestItem

_PURPOSE_LABELS = {
    "registration": "creating your account",
    "login": "signing in",
}


def _send(message: EmailMessage) -> None:
    """Single SMTP transport path for every outbound email (Mailpit in dev,
    the institution's SMTP server in production — see app/config.py)."""
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        if settings.smtp_user and settings.smtp_password:
            smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(message)


def send_otp_email(to: str, code: str, purpose: str) -> None:
    label = _PURPOSE_LABELS.get(purpose, purpose)
    message = EmailMessage()
    message["Subject"] = f"MEDIATRON — verification code ({code})"
    message["From"] = settings.smtp_from
    message["To"] = to
    message.set_content(
        f"Here is your verification code for {label} on the MEDIATRON platform:\n\n"
        f"    {code}\n\n"
        f"This code expires in {settings.otp_expire_minutes} minutes. "
        f"If you didn't request this, you can safely ignore this email."
    )
    _send(message)


def send_registration_link_email(to: str, link: str) -> None:
    """Spec §2.4: registration verification is an emailed clickable link,
    valid for `settings.registration_link_expire_hours` — distinct from the
    OTP codes above, which login's 2FA step still uses."""
    message = EmailMessage()
    message["Subject"] = "MEDIATRON — confirm your account"
    message["From"] = settings.smtp_from
    message["To"] = to
    message.set_content(
        "Click the link below to confirm your MEDIATRON lab member account:\n\n"
        f"    {link}\n\n"
        f"This link expires in {settings.registration_link_expire_hours} hours. "
        "If you didn't request this, you can safely ignore this email."
    )
    _send(message)


# --- Newsletter + contact ------------------------------------------------
# Copy for all of these lives in app/email_templates.py.

def _newsletter_from() -> str:
    return settings.newsletter_from or settings.smtp_from


def _build_alternative(subject: str, text_body: str, html_body: str, *, sender: str, to: str) -> EmailMessage:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = to
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")
    return message


def send_newsletter_welcome_email(to: str, unsubscribe_url: str) -> None:
    subject, text_body, html_body = email_templates.newsletter_welcome(unsubscribe_url)
    message = _build_alternative(subject, text_body, html_body, sender=_newsletter_from(), to=to)
    message["List-Unsubscribe"] = f"<{unsubscribe_url}>"
    _send(message)


def send_newsletter_digest_email(to: str, items: list[DigestItem], unsubscribe_url: str, home_url: str) -> None:
    subject, text_body, html_body = email_templates.newsletter_digest(items, unsubscribe_url, home_url)
    message = _build_alternative(subject, text_body, html_body, sender=_newsletter_from(), to=to)
    # RFC 8058 one-click unsubscribe, honoured by Gmail/Outlook's header button.
    message["List-Unsubscribe"] = f"<{unsubscribe_url}>"
    message["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    _send(message)


def send_newsletter_unsubscribe_confirmation_email(to: str) -> None:
    subject, text_body, html_body = email_templates.newsletter_unsubscribed()
    _send(_build_alternative(subject, text_body, html_body, sender=_newsletter_from(), to=to))


def send_contact_notification_email(*, name: str, from_email: str, subject: str | None, message_body: str) -> None:
    """Sent to the lab's contact inbox for every Contact-form submission, with
    Reply-To set to the visitor so a reply goes straight back to them."""
    mail_subject, text_body, html_body = email_templates.contact_notification(name, from_email, subject, message_body)
    message = _build_alternative(
        mail_subject, text_body, html_body, sender=settings.smtp_from, to=settings.contact_inbox
    )
    message["Reply-To"] = from_email
    _send(message)


def send_contact_ack_email(to: str, name: str) -> None:
    subject, text_body, html_body = email_templates.contact_acknowledgement(name)
    _send(_build_alternative(subject, text_body, html_body, sender=settings.smtp_from, to=to))


def send_event_pending_review_email(to: str, *, title: str, action: str, review_url: str) -> None:
    """Tells the Lab Head the Administrator has parked an event/news change
    for approval — see routers/news.py. Call site treats delivery as
    best-effort."""
    subject, text_body, html_body = email_templates.event_pending_review(title, action, review_url)
    _send(_build_alternative(subject, text_body, html_body, sender=settings.smtp_from, to=to))
