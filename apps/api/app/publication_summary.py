"""Server-side twin of apps/web/lib/publicationSummary.ts — the always-present
description for a publication.

Publications imported from bibliographic exports (scripts/import_scopus_export.py
/ scripts/seed_publications.py) have no `abstract` and no `keywords`. Rather
than index / answer with a bare title, synthesise one descriptive sentence
from the metadata that *is* on record — type, authors, venue, year — so:

  * every publication chunk in the semantic index (app/rag.py) carries real
    descriptive text, not just "<title>. Published in <venue>", and
  * the chatbot's "summarise this paper" path always has something concrete
    to say when no real abstract exists (and can flag it as auto-generated).

Keep this in sync with the TypeScript version — same layered fallback, same
wording.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import (
    Member,
    Publication,
    PublicationAuthor,
    PublicationBookDetails,
    PublicationConferenceDetails,
    PublicationJournalDetails,
)

_TYPE_NOUN = {
    "journal": "journal article",
    "conference": "conference paper",
    "book_chapter": "book chapter",
    "preprint": "preprint",
}


def _format_author_list(names: list[str]) -> str:
    names = [n.strip() for n in names if n and n.strip()]
    if not names:
        return "MEDIATRON researchers"
    if len(names) == 1:
        return names[0]
    if len(names) == 2:
        return f"{names[0]} and {names[1]}"
    if len(names) <= 4:
        return f"{', '.join(names[:-1])} and {names[-1]}"
    return f"{', '.join(names[:3])} and {len(names) - 3} others"


def author_names(db: Session, pub: Publication) -> list[str]:
    """Ordered display names (internal member name, else external_name)."""
    rows = db.execute(
        select(PublicationAuthor, Member)
        .outerjoin(Member, PublicationAuthor.member_id == Member.id)
        .where(PublicationAuthor.publication_id == pub.id)
        .order_by(PublicationAuthor.author_position)
    ).all()
    out: list[str] = []
    for a, m in rows:
        name = f"{m.first_name} {m.last_name}".strip() if m else (a.external_name or "").strip()
        if name:
            out.append(name)
    return out


def recent_publication_titles(db: Session, member_id, limit: int = 5) -> list[str]:
    """Titles of a member's most recent confirmed publications — folded into
    their RAG chunk so "what does <member> work on" retrieves the person."""
    rows = db.execute(
        select(Publication.title)
        .join(PublicationAuthor, PublicationAuthor.publication_id == Publication.id)
        .where(
            PublicationAuthor.member_id == member_id,
            PublicationAuthor.is_internal.is_(True),
            Publication.status == "confirmed",
        )
        .order_by(Publication.publication_date.desc().nulls_last())
        .limit(limit)
    ).all()
    return [r[0] for r in rows]


def venue_of(db: Session, pub: Publication) -> str | None:
    if pub.type == "journal":
        d = db.get(PublicationJournalDetails, pub.id)
        return d.journal_name if d else None
    if pub.type == "conference":
        d = db.get(PublicationConferenceDetails, pub.id)
        return d.conference_name if d else None
    if pub.type == "book_chapter":
        d = db.get(PublicationBookDetails, pub.id)
        return d.publisher if d else None
    return None


def generated_summary(
    db: Session,
    pub: Publication,
    *,
    venue: str | None = None,
    authors: list[str] | None = None,
) -> str:
    """The one-sentence metadata description — mirrors publicationSummary.ts's
    `generated` branch. Callers that already loaded venue/authors can pass
    them in to skip the extra queries."""
    if venue is None:
        venue = venue_of(db, pub)
    if authors is None:
        authors = author_names(db, pub)

    noun = _TYPE_NOUN.get(pub.type, "publication")
    sentence = f"A {noun} by {_format_author_list(authors)}"
    if venue:
        sentence += f", published by {venue}" if pub.type == "book_chapter" else f", published in {venue}"
    if pub.publication_date:
        sentence += f" ({pub.publication_date.year})"
    sentence += "."

    keywords = [k.strip() for k in (pub.keywords or []) if k and k.strip()][:4]
    if keywords:
        sentence += f" Topics covered include {', '.join(keywords)}."
    elif pub.doi:
        sentence += f" The full record is available via DOI {pub.doi}."
    return sentence


def summary_text(
    db: Session,
    pub: Publication,
    *,
    venue: str | None = None,
    authors: list[str] | None = None,
) -> tuple[str, bool]:
    """`(text, generated)` — the real abstract when present, else the metadata
    sentence. `generated=True` means callers should label it as
    auto-generated (same contract as publicationSummary.ts)."""
    real = (pub.abstract or "").strip()
    if real:
        return real, False
    return generated_summary(db, pub, venue=venue, authors=authors), True
