"""All outbound email copy for the newsletter + contact features, in one
place so the wording can be reviewed and tweaked without touching transport
code. Each function returns ``(subject, text_body, html_body)``.

`app/email.py` is the transport layer (SMTP envelope + headers); it imports
these. Nothing here touches the database or the network — URLs and dynamic
values are passed in by the caller.
"""
from __future__ import annotations

from dataclasses import dataclass
from html import escape

_SIGNATURE_TEXT = "— The MEDIATRON team\nMEDIATRON Research Laboratory · SUP'COM, Tunis"
_SIGNATURE_HTML = (
    '<p style="margin:24px 0 0;color:#64748b;font-size:13px;line-height:1.5">'
    "&mdash; The MEDIATRON team<br>MEDIATRON Research Laboratory &middot; SUP'COM, Tunis</p>"
)


@dataclass(frozen=True)
class DigestItem:
    """One line in the weekly digest. `kind` is 'publication' | 'news' |
    'project'; `date` is a pre-formatted display string (or None)."""

    kind: str
    title: str
    url: str
    date: str | None = None


def _html_page(body: str) -> str:
    """Wraps a fragment in the minimal, table-free shell every message shares.
    Inline styles only — mail clients strip <style>/<head>."""
    return (
        '<div style="margin:0;padding:24px;background:#f1f5f9">'
        '<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;'
        'border-radius:12px;padding:32px;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\','
        'Roboto,Helvetica,Arial,sans-serif;color:#0f172a;font-size:15px;line-height:1.6">'
        '<p style="margin:0 0 24px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;'
        'font-size:12px;color:#0ea5e9">MEDIATRON</p>'
        f"{body}"
        f"{_SIGNATURE_HTML}"
        "</div></div>"
    )


def _unsubscribe_footer_text(unsubscribe_url: str) -> str:
    return (
        "\n\nYou are receiving this because you subscribed to the MEDIATRON newsletter.\n"
        f"Unsubscribe at any time: {unsubscribe_url}"
    )


def _unsubscribe_footer_html(unsubscribe_url: str) -> str:
    return (
        '<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e2e8f0;'
        'color:#94a3b8;font-size:12px;line-height:1.5">'
        "You are receiving this because you subscribed to the MEDIATRON newsletter.<br>"
        f'<a href="{escape(unsubscribe_url, quote=True)}" style="color:#94a3b8">Unsubscribe</a> at any time.</p>'
    )


# --- Newsletter -------------------------------------------------------------

def newsletter_welcome(unsubscribe_url: str) -> tuple[str, str, str]:
    subject = "Welcome to the MEDIATRON newsletter"
    text = (
        "Welcome to MEDIATRON!\n\n"
        "Thanks for subscribing. From now on you'll get a short email once a week "
        "whenever the laboratory publishes new research papers, posts news, or starts "
        "new projects. If a week has nothing new, we won't email you.\n"
        f"{_SIGNATURE_TEXT}"
        f"{_unsubscribe_footer_text(unsubscribe_url)}"
    )
    html = _html_page(
        '<h1 style="margin:0 0 16px;font-size:22px">Welcome to MEDIATRON!</h1>'
        '<p style="margin:0 0 16px">Thanks for subscribing. From now on you\'ll get a short email '
        "once a week whenever the laboratory publishes new research papers, posts news, or starts "
        "new projects. If a week has nothing new, we won't email you.</p>"
        f"{_unsubscribe_footer_html(unsubscribe_url)}"
    )
    return subject, text, html


_KIND_LABELS = {
    "publication": "New publications",
    "news": "Latest news",
    "project": "New projects",
}
_KIND_ORDER = ["publication", "news", "project"]


def newsletter_digest(items: list[DigestItem], unsubscribe_url: str, home_url: str) -> tuple[str, str, str]:
    grouped: dict[str, list[DigestItem]] = {}
    for item in items:
        grouped.setdefault(item.kind, []).append(item)

    total = len(items)
    subject = f"MEDIATRON this week — {total} new update{'s' if total != 1 else ''}"

    browse_text = f"\nSee everything on the MEDIATRON website: {home_url}"
    browse_html = (
        f'<p style="margin:24px 0 0"><a href="{escape(home_url, quote=True)}" '
        'style="color:#0ea5e9;font-weight:600;text-decoration:none">Browse everything on the MEDIATRON website &rarr;</a></p>'
    )

    text_parts = ["Here's what's new at MEDIATRON this week:\n"]
    html_parts = ['<h1 style="margin:0 0 16px;font-size:22px">This week at MEDIATRON</h1>']
    for kind in _KIND_ORDER:
        group = grouped.get(kind)
        if not group:
            continue
        text_parts.append(f"\n{_KIND_LABELS[kind]}")
        text_parts.append("-" * len(_KIND_LABELS[kind]))
        html_parts.append(
            f'<h2 style="margin:24px 0 8px;font-size:13px;letter-spacing:0.08em;'
            f'text-transform:uppercase;color:#64748b">{_KIND_LABELS[kind]}</h2>'
            '<ul style="margin:0;padding:0;list-style:none">'
        )
        for item in group:
            suffix = f" ({item.date})" if item.date else ""
            text_parts.append(f"- {item.title}{suffix}\n  {item.url}")
            html_parts.append(
                '<li style="margin:0 0 10px">'
                f'<a href="{escape(item.url, quote=True)}" style="color:#0ea5e9;text-decoration:none">'
                f"{escape(item.title)}</a>"
                + (f'<span style="color:#94a3b8"> &middot; {escape(item.date)}</span>' if item.date else "")
                + "</li>"
            )
        html_parts.append("</ul>")

    text = (
        "\n".join(text_parts)
        + f"\n{browse_text}"
        + f"\n\n{_SIGNATURE_TEXT}"
        + _unsubscribe_footer_text(unsubscribe_url)
    )
    html = _html_page("".join(html_parts) + browse_html + _unsubscribe_footer_html(unsubscribe_url))
    return subject, text, html


def newsletter_unsubscribed() -> tuple[str, str, str]:
    subject = "You've been unsubscribed from the MEDIATRON newsletter"
    text = (
        "You've been removed from the MEDIATRON newsletter and won't receive any more "
        "emails from us. If this was a mistake, you can subscribe again from the lab's "
        "website at any time.\n"
        f"{_SIGNATURE_TEXT}"
    )
    html = _html_page(
        '<h1 style="margin:0 0 16px;font-size:22px">You\'ve been unsubscribed</h1>'
        '<p style="margin:0">You\'ve been removed from the MEDIATRON newsletter and won\'t receive '
        "any more emails from us. If this was a mistake, you can subscribe again from the lab's "
        "website at any time.</p>"
    )
    return subject, text, html


# --- Contact form ---------------------------------------------------------

def contact_notification(name: str, email: str, subject: str | None, message: str) -> tuple[str, str, str]:
    subj_line = subject.strip() if subject and subject.strip() else "(no subject)"
    mail_subject = f"[Contact form] {subj_line}"
    text = (
        f"New message from the MEDIATRON website contact form.\n\n"
        f"Name:    {name}\n"
        f"Email:   {email}\n"
        f"Subject: {subj_line}\n\n"
        f"{message}\n\n"
        "-- \nReply directly to this email to answer the sender."
    )
    html = _html_page(
        '<h1 style="margin:0 0 16px;font-size:20px">New contact-form message</h1>'
        '<table style="border-collapse:collapse;margin:0 0 16px;font-size:14px">'
        f'<tr><td style="padding:2px 12px 2px 0;color:#64748b">Name</td><td>{escape(name)}</td></tr>'
        f'<tr><td style="padding:2px 12px 2px 0;color:#64748b">Email</td>'
        f'<td><a href="mailto:{escape(email, quote=True)}" style="color:#0ea5e9">{escape(email)}</a></td></tr>'
        f'<tr><td style="padding:2px 12px 2px 0;color:#64748b">Subject</td><td>{escape(subj_line)}</td></tr>'
        "</table>"
        f'<p style="margin:0 0 16px;white-space:pre-wrap">{escape(message)}</p>'
        '<p style="margin:0;color:#94a3b8;font-size:12px">Reply directly to this email to answer the sender.</p>'
    )
    return mail_subject, text, html


def contact_acknowledgement(name: str) -> tuple[str, str, str]:
    first = name.strip().split(" ")[0] if name.strip() else "there"
    subject = "We received your message — MEDIATRON"
    text = (
        f"Hi {first},\n\n"
        "Thanks for reaching out to MEDIATRON. Your message has been received and a member "
        "of the laboratory will get back to you as soon as possible.\n\n"
        "This is an automatic confirmation — there's no need to reply.\n"
        f"{_SIGNATURE_TEXT}"
    )
    html = _html_page(
        f'<h1 style="margin:0 0 16px;font-size:22px">Thanks, {escape(first)}!</h1>'
        '<p style="margin:0 0 16px">Your message has been received and a member of the laboratory '
        "will get back to you as soon as possible.</p>"
        '<p style="margin:0;color:#64748b;font-size:13px">This is an automatic confirmation — '
        "there's no need to reply.</p>"
    )
    return subject, text, html


# --- Admin → Lab Head content review ------------------------------------

_EVENT_ACTION_PHRASES = {
    "pending_add": "a new event to publish",
    "pending_update": "an edit to a published event",
    "pending_delete": "a request to remove a published event",
}


def event_pending_review(title: str, action: str, review_url: str) -> tuple[str, str, str]:
    """Sent to the Lab Head when the Administrator submits an event/news
    change for approval (see routers/news.py). `action` is one of
    pending_add / pending_update / pending_delete."""
    phrase = _EVENT_ACTION_PHRASES.get(action, "a change to review")
    subject = "MEDIATRON — an event is waiting for your review"
    text = (
        f"The administrator has submitted {phrase} on the MEDIATRON platform:\n\n"
        f"    {title}\n\n"
        "Nothing is published until you approve it. Review pending items here:\n"
        f"    {review_url}\n"
        f"{_SIGNATURE_TEXT}"
    )
    html = _html_page(
        '<h1 style="margin:0 0 16px;font-size:20px">An event is waiting for your review</h1>'
        f'<p style="margin:0 0 16px">The administrator has submitted {escape(phrase)} '
        "on the MEDIATRON platform:</p>"
        f'<p style="margin:0 0 16px;font-weight:600">{escape(title)}</p>'
        '<p style="margin:0 0 16px">Nothing is published until you approve it.</p>'
        f'<p style="margin:0"><a href="{escape(review_url, quote=True)}" '
        'style="color:#0ea5e9;font-weight:600;text-decoration:none">Review pending items &rarr;</a></p>'
    )
    return subject, text, html
