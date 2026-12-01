"""Bulk import of the lab's publication back-catalogue from a bibliographic
export, read from the two CSVs next to this script.

Run once:

    python scripts/seed_publications.py

Inserted directly (status='confirmed', no initiator), same rationale as
seed_members.py: this is a bulk historical import, not an admin proposing a
change. Not every publication in the source resolves to a lab author (older
entries especially) — those import with just the raw external author list.
The import does not need to be exhaustive: admins and members can add and
fix publications through the app afterwards.

NOTE — This public repository ships a SYNTHETIC publication set. The CSVs
next to this script are generated; see data/README.md.
"""

import csv
import re
import sys
import unicodedata
from collections import defaultdict
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Member,
    Publication,
    PublicationAuthor,
    PublicationBookDetails,
    PublicationConferenceDetails,
    PublicationJournalDetails,
)

DATA_DIR = Path(__file__).resolve().parent / "data"
PUBS_CSV = DATA_DIR / "scopus_publications.csv"
LINKS_CSV = DATA_DIR / "scopus_publication_author_links.csv"

TYPE_MAP = {
    "JOURNAL": "journal",
    "CONFERENCE_C": "conference",
    "BOOK_CHAPTER": "book_chapter",
    "OTHER": "journal",
}


def slugify(text: str) -> str:
    text = text.lower()
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")


def norm_name(*parts: str) -> str:
    return re.sub(r"\s+", "", "".join(parts)).casefold()


def pub_key(title: str, year: str) -> tuple[str, str]:
    return (title.strip().casefold(), year.strip())


def main() -> None:
    db = SessionLocal()
    try:
        # Build a name -> member lookup, tolerant of first/last name order
        # swaps, which bibliographic exports frequently contain for
        # multi-word names.
        members_by_name: dict[str, Member] = {}
        for m in db.query(Member).all():
            members_by_name[norm_name(m.first_name, m.last_name)] = m
            members_by_name[norm_name(m.last_name, m.first_name)] = m

        links_by_pub: dict[tuple[str, str], list[tuple[str, str]]] = defaultdict(list)
        with open(LINKS_CSV, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                key = pub_key(row["publication_title"], row["publication_year"])
                links_by_pub[key].append((row["member_first_name"], row["member_last_name"]))

        existing_titles_years = {
            pub_key(p.title, str(p.publication_date.year)) for p in db.query(Publication).all() if p.publication_date
        }
        existing_slugs = {s for (s,) in db.query(Publication.slug).filter(Publication.slug.isnot(None)).all()}

        created = 0
        internal_author_links = 0
        external_author_links = 0
        skipped_duplicates = 0

        with open(PUBS_CSV, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                title = row["title"].strip()
                year = row["publication_year"].strip()
                key = pub_key(title, year)
                if key in existing_titles_years:
                    skipped_duplicates += 1
                    continue
                existing_titles_years.add(key)

                pub_type = TYPE_MAP.get(row["publication_type"], "journal")
                doi = row["doi"].strip() or None

                slug = base_slug = slugify(title)[:180]
                n = 2
                while slug in existing_slugs:
                    slug = f"{base_slug}-{n}"
                    n += 1
                existing_slugs.add(slug)

                pub = Publication(
                    type=pub_type,
                    slug=slug,
                    title=title,
                    doi=doi,
                    publication_date=date(int(year), 1, 1) if year else None,
                    status="confirmed",
                )
                db.add(pub)
                db.flush()  # need pub.id for the detail/author rows below
                created += 1

                if pub_type == "journal":
                    db.add(
                        PublicationJournalDetails(
                            publication_id=pub.id,
                            journal_name=row["source_title"] or "—",
                            indexation="Scopus",
                        )
                    )
                elif pub_type == "book_chapter":
                    db.add(
                        PublicationBookDetails(
                            publication_id=pub.id,
                            year=int(year) if year else date.today().year,
                            publisher=row["source_title"] or None,
                        )
                    )
                else:
                    db.add(
                        PublicationConferenceDetails(
                            publication_id=pub.id,
                            conference_name=row["source_title"] or None,
                            publisher_link=(row["external_url"] or None) if not doi else None,
                        )
                    )

                authors = links_by_pub.get(key, [])
                for position, (first, last) in enumerate(authors, start=1):
                    member = members_by_name.get(norm_name(first, last))
                    if member:
                        db.add(
                            PublicationAuthor(
                                publication_id=pub.id,
                                author_position=position,
                                is_internal=True,
                                member_id=member.id,
                            )
                        )
                        internal_author_links += 1
                    else:
                        db.add(
                            PublicationAuthor(
                                publication_id=pub.id,
                                author_position=position,
                                is_internal=False,
                                external_name=f"{first} {last}".strip(),
                            )
                        )
                        external_author_links += 1

        db.commit()
        print(f"Inserted {created} publications ({skipped_duplicates} skipped as already present).")
        print(f"Linked {internal_author_links} internal authors, {external_author_links} external/unmatched authors.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
