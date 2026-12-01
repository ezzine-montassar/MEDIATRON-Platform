"""Import of a richer Scopus snapshot than the CSVs seed_members.py /
seed_publications.py are built from: an .xlsx workbook carrying internal
members, external co-authors, publications with citation counts, EID,
open-access status and pages, publication<->author links, and project and
event rows (the latter imported as News items — see import_events below).

Run once, safe to re-run (idempotent — matches existing rows by email/DOI/
code/title+date and only fills in what's missing or refreshes Scopus stats,
same conventions as seed_members.py / seed_publications.py /
enrich_from_old_project.py):

    python scripts/import_scopus_export.py <path-to-xlsx>

The workbook lives outside this repository and is not published with it, so
the path must be passed explicitly.

Notes on scope:
  - "External" rows never become `members` rows (that table is the auth
    whitelist) — they populate publication_authors.external_name /
    external_scopus_author_id instead.
  - Internal rows with no email can't be matched-by-email or
    created (members.email is NOT NULL UNIQUE) — best-effort name matching
    still applies, but if that also fails they're skipped and logged.
  - publication_authors is rebuilt (delete+reinsert) for every publication
    touched by publication_membre_postgres, replacing whatever authors it
    already had — the Excel is the more authoritative source for this link.
  - phd_profiles is only enriched for members whose Excel doctorat_supcom is
    'In progress' (current candidates) — 'Defended' entries on long-tenured
    faculty describe their own decades-old doctorate, not a lab-supervised
    thesis in progress, and titre_these is blank for almost all of them.
"""

import re
import sys
import unicodedata
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import openpyxl  # noqa: E402
from sqlalchemy.dialects.postgresql import insert as pg_insert  # noqa: E402

from app.db import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    Member,
    News,
    Project,
    Publication,
    PublicationAuthor,
    PublicationBookDetails,
    PublicationConferenceDetails,
    PublicationJournalDetails,
    news_members_table,
    project_members_table,
)

# The source workbook is not part of this repository; pass its path as the
# first argument.
DEFAULT_XLSX_PATH = Path("scopus_export.xlsx")

GRADE_TO_CATEGORY = {
    "Professor": "professor",
    "Senior lecturer": "associate_professor",
    "Assistant Professor": "assistant_professor",
    "Assistant": "assistant_professor",
    "Doctor": "doctor",
    "Postdoctoral Researcher": "doctor",
    "PhD Candidate": "phd_student",
    # "Ingénieur"/"IT Technologist" have no matching role in the spec's
    # 5-role table (Table 4) — left uncategorized, same as any other grade
    # not in this map.
}

DOMAIN_TO_INSTITUTION = {
    "isgb.ucar.tn": "ISG Bizerte",
    "insat.ucar.tn": "INSAT",
    "esen.tn": "ESEN",
    "nt-nsc.com": "NT-NSC",
}

TYPE_DOCUMENT_MAP = {
    "Article": "journal",
    "Conference paper": "conference",
    "Book chapter": "book_chapter",
    "Review": "journal",
    "Editorial": "journal",
    "Erratum": "journal",
}

PROJECT_CATEGORY_MAP = {"International": "international", "National": "national"}
PROJECT_STATUS_MAP = {"In progress": "ongoing", "Completed": "completed", "Planned": "upcoming"}

# Raw Excel "categorie" values -> News.category (spec Table 15's fixed
# taxonomy). Events no longer has its own type taxonomy — it was merged into
# News (see models.News.CATEGORIES) — so anything without a direct match
# (workshop/forum/scientific-day/meeting/research-day/transfer-day) falls
# back to 'general'.
EVENT_CATEGORY_MAP = {
    "Workshop": "general",
    "Seminar": "seminar",
    "Forum": "general",
    "Scientific Day": "general",
    "Meeting": "general",
    "Research Day": "general",
    "Symposium": "conference",
    "Transfer Day": "general",
}


# ---------------------------------------------------------------------------
# Small shared helpers (kept self-contained like the other scripts/*.py files
# rather than importing from each other)
# ---------------------------------------------------------------------------

def slugify(text: str) -> str:
    text = text.lower()
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")


def norm_name(*parts: str) -> str:
    return re.sub(r"\s+", "", "".join(parts)).casefold()


def clean_str(value) -> str | None:
    if value is None:
        return None
    s = str(value).strip()
    return s or None


def clean_int(value) -> int | None:
    if value in (None, ""):
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        try:
            return int(float(value))
        except (TypeError, ValueError):
            return None


def excel_serial_to_date(value) -> date | None:
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return date(1899, 12, 30) + timedelta(days=int(value))


def split_name(full_name: str) -> tuple[str, str]:
    """Excel names are "LASTNAME Firstname" (last name in caps, possibly
    multi-word, e.g. "BEN SALAH Amira", "EL KAMEL Mohamed Ali") — take the
    leading run of all-caps tokens as the last name."""
    tokens = full_name.split()
    i = 0
    while i < len(tokens) and tokens[i].isupper():
        i += 1
    if i == 0:
        i = 1
    last = " ".join(tokens[:i]).title()
    first = " ".join(tokens[i:]) or last
    return first, last


def next_unique_slug(base: str, existing: set[str]) -> str:
    slug = base = base or "item"
    n = 2
    while slug in existing:
        slug = f"{base}-{n}"
        n += 1
    existing.add(slug)
    return slug


def read_sheet(ws) -> list[dict]:
    rows_iter = ws.iter_rows(values_only=True)
    header = [str(h) if h is not None else "" for h in next(rows_iter)]
    records = []
    for row in rows_iter:
        if all(v is None for v in row):
            continue
        records.append({header[i]: row[i] for i in range(len(header))})
    return records


# ---------------------------------------------------------------------------
# Members
# ---------------------------------------------------------------------------

def import_members(db, rows: list[dict]) -> dict[str, Member]:
    existing_by_email = {m.email.casefold(): m for m in db.query(Member).all()}
    existing_by_name: dict[str, Member] = {}
    for m in db.query(Member).all():
        existing_by_name[norm_name(m.first_name, m.last_name)] = m
        existing_by_name[norm_name(m.last_name, m.first_name)] = m
    existing_slugs = {s for (s,) in db.query(Member.slug).filter(Member.slug.isnot(None)).all()}

    excel_id_to_member: dict[str, Member] = {}
    created = matched = unresolved = 0

    for row in rows:
        if row.get("type_membre") != "Internal":
            continue
        excel_id = row.get("id")
        email = clean_str(row.get("email"))
        full_name = clean_str(row.get("nom_et_prenom"))
        if not full_name:
            unresolved += 1
            continue
        first, last = split_name(full_name)

        member = None
        if email:
            member = existing_by_email.get(email.casefold())
        if member is None:
            member = existing_by_name.get(norm_name(first, last)) or existing_by_name.get(norm_name(last, first))

        grade = clean_str(row.get("grade"))
        bio = clean_str(row.get("biographie"))
        scopus_id = clean_str(row.get("scopus_authour_id"))
        doc_count = clean_int(row.get("nombre_de_documents"))

        if member is None:
            if not email:
                unresolved += 1
                continue
            slug = next_unique_slug(slugify(full_name), existing_slugs)
            member = Member(
                first_name=first,
                last_name=last,
                slug=slug,
                email=email,
                grade=grade,
                category=GRADE_TO_CATEGORY.get(grade),
                institution=DOMAIN_TO_INSTITUTION.get(email.split("@")[-1].lower(), "SUP'COM"),
                status="confirmed",
                bio=bio,
                scopus_author_id=scopus_id,
                scopus_document_count=doc_count,
            )
            db.add(member)
            db.flush()
            existing_by_email[email.casefold()] = member
            existing_by_name[norm_name(first, last)] = member
            created += 1
        else:
            if not member.bio and bio:
                member.bio = bio
            if not member.grade and grade:
                member.grade = grade
                if not member.category:
                    member.category = GRADE_TO_CATEGORY.get(grade)
            if scopus_id:
                member.scopus_author_id = scopus_id
            if doc_count is not None:
                member.scopus_document_count = doc_count
            matched += 1

        excel_id_to_member[excel_id] = member

    db.flush()
    print(f"Members: created {created}, matched/enriched {matched}, unresolved (no email/match) {unresolved}.")
    return excel_id_to_member


def enrich_phd_profiles(db, rows: list[dict], excel_id_to_member: dict[str, Member]) -> None:
    """Fills the thesis_* fields on Member for PhD students (category = 'phd_student')
    — the public profile page shows these in place of the generic bio/title
    block. Only sets a field if it's currently blank, so a later completed
    thesis (director/co-director/defense_date filled in by the Lab Head
    through the app) is never overwritten by a re-run of this import."""
    updated = 0
    for row in rows:
        if row.get("type_membre") != "Internal" or row.get("doctorat_supcom") != "In progress":
            continue
        member = excel_id_to_member.get(row.get("id"))
        if member is None:
            continue

        thesis_title = clean_str(row.get("titre_these"))
        director_member = excel_id_to_member.get(row.get("directeur_these_id"))
        co_director_member = excel_id_to_member.get(row.get("co_directeur_these_id"))
        director_name = f"{director_member.first_name} {director_member.last_name}" if director_member else None
        co_director_name = (
            f"{co_director_member.first_name} {co_director_member.last_name}" if co_director_member else None
        )
        enrollment_year = clean_int(row.get("annee_inscription"))

        changed = False
        if not member.thesis_title and thesis_title:
            member.thesis_title = thesis_title
            changed = True
        if not member.thesis_director_name and director_name:
            member.thesis_director_name = director_name
            changed = True
        if not member.thesis_co_director_name and co_director_name:
            member.thesis_co_director_name = co_director_name
            changed = True
        if not member.thesis_first_enrollment_year and enrollment_year:
            member.thesis_first_enrollment_year = enrollment_year
            changed = True
        if changed:
            updated += 1

    db.flush()
    print(f"PhD thesis info: updated {updated} member records.")


# ---------------------------------------------------------------------------
# Publications
# ---------------------------------------------------------------------------

def import_publications(db, rows: list[dict]) -> dict[str, Publication]:
    unknown_types = {row.get("type_document") for row in rows} - set(TYPE_DOCUMENT_MAP) - {None, ""}
    if unknown_types:
        raise SystemExit(f"Unknown publication type_document values, update TYPE_DOCUMENT_MAP: {unknown_types}")

    by_doi = {p.doi.casefold(): p for p in db.query(Publication).all() if p.doi}
    by_title_year = {
        (p.title.strip().casefold(), p.publication_date.year): p
        for p in db.query(Publication).all()
        if p.publication_date
    }
    existing_slugs = {s for (s,) in db.query(Publication.slug).filter(Publication.slug.isnot(None)).all()}

    excel_id_to_pub: dict[str, Publication] = {}
    created = updated = 0

    for row in rows:
        title = clean_str(row.get("titre"))
        if not title:
            continue
        year = clean_int(row.get("annee"))
        doi = clean_str(row.get("doi"))

        pub = by_doi.get(doi.casefold()) if doi else None
        if pub is None and year:
            pub = by_title_year.get((title.casefold(), year))

        pub_type = TYPE_DOCUMENT_MAP.get(row.get("type_document"), "journal")
        source_title = clean_str(row.get("titre_source"))
        volume = clean_str(row.get("volume"))
        scopus_url = clean_str(row.get("lien"))

        if pub is None:
            slug = next_unique_slug(slugify(title)[:180], existing_slugs)
            pub = Publication(
                type=pub_type,
                slug=slug,
                title=title,
                doi=doi,
                publication_date=date(year, 1, 1) if year else None,
                status="confirmed",
            )
            db.add(pub)
            db.flush()
            if pub_type == "journal":
                db.add(
                    PublicationJournalDetails(
                        publication_id=pub.id, journal_name=source_title or "—", volume=volume, indexation="Scopus"
                    )
                )
            elif pub_type == "conference":
                db.add(
                    PublicationConferenceDetails(
                        publication_id=pub.id,
                        conference_name=source_title,
                        publisher_link=scopus_url if not doi else None,
                    )
                )
            elif pub_type == "book_chapter":
                db.add(
                    PublicationBookDetails(publication_id=pub.id, year=year or datetime.now().year, publisher=source_title)
                )
            created += 1
            if doi:
                by_doi[doi.casefold()] = pub
            if year:
                by_title_year[(title.casefold(), year)] = pub
        else:
            updated += 1

        # Scopus metadata always refreshes to the latest snapshot, on both
        # newly-created and already-matched publications.
        citations = clean_int(row.get("citations"))
        if citations is not None:
            pub.citation_count = citations
        pub.scopus_eid = clean_str(row.get("eid")) or pub.scopus_eid
        pub.scopus_url = scopus_url or pub.scopus_url
        pub.open_access_type = clean_str(row.get("type_acces")) or pub.open_access_type
        pub.issue = clean_str(row.get("issue")) or pub.issue
        pub.article_number = clean_str(row.get("numero_article")) or pub.article_number
        pub.page_start = clean_str(row.get("page_debut")) or pub.page_start
        pub.page_end = clean_str(row.get("page_fin")) or pub.page_end

        excel_id_to_pub[row.get("id")] = pub

    db.flush()
    print(f"Publications: created {created}, updated {updated}.")
    return excel_id_to_pub


def import_publication_authors(
    db,
    link_rows: list[dict],
    excel_id_to_pub: dict[str, Publication],
    excel_id_to_member: dict[str, Member],
    member_rows_by_id: dict[str, dict],
) -> None:
    by_pub: dict[str, list[str]] = defaultdict(list)
    for row in link_rows:
        by_pub[row.get("publication_id")].append(row.get("membre_id"))

    # Several distinct Excel publication rows can resolve to the same
    # already-existing DB publication (title+year fallback matching, no
    # DOI on either side) — only rebuild each real publication's author
    # list once per run, first Excel row wins, or the delete+reinsert
    # below would collide on (publication_id, author_position).
    touched_pub_ids: set = set()
    touched = skipped_dupe = 0
    for pub_excel_id, member_excel_ids in by_pub.items():
        pub = excel_id_to_pub.get(pub_excel_id)
        if pub is None:
            continue
        if pub.id in touched_pub_ids:
            skipped_dupe += 1
            continue
        touched_pub_ids.add(pub.id)
        db.query(PublicationAuthor).filter(PublicationAuthor.publication_id == pub.id).delete(
            synchronize_session=False
        )
        position = 0
        for member_excel_id in member_excel_ids:
            member = excel_id_to_member.get(member_excel_id)
            if member is not None:
                position += 1
                db.add(
                    PublicationAuthor(
                        publication_id=pub.id, author_position=position, is_internal=True, member_id=member.id
                    )
                )
                continue
            src = member_rows_by_id.get(member_excel_id, {})
            name = clean_str(src.get("nom_et_prenom"))
            if not name:
                continue
            position += 1
            db.add(
                PublicationAuthor(
                    publication_id=pub.id,
                    author_position=position,
                    is_internal=False,
                    external_name=name,
                    external_scopus_author_id=clean_str(src.get("scopus_authour_id")),
                )
            )
        touched += 1

    db.flush()
    print(f"Publication authors: rebuilt links for {touched} publications ({skipped_dupe} duplicate Excel rows skipped).")


# ---------------------------------------------------------------------------
# Projects (explicitly demo/synthetic data — imported anyway to populate the
# site's Projects section)
# ---------------------------------------------------------------------------

def import_projects(db, rows: list[dict], excel_id_to_member: dict[str, Member]) -> dict[str, Project]:
    existing_by_code = {p.code: p for p in db.query(Project).all() if p.code}
    existing_slugs = {s for (s,) in db.query(Project.slug).filter(Project.slug.isnot(None)).all()}

    excel_id_to_project: dict[str, Project] = {}
    created = updated = 0

    for row in rows:
        title = clean_str(row.get("titre"))
        if not title:
            continue
        code = clean_str(row.get("code"))
        project = existing_by_code.get(code) if code else None

        category = PROJECT_CATEGORY_MAP.get(row.get("categorie"))
        project_status = PROJECT_STATUS_MAP.get(row.get("statut"))
        start_year = clean_int(row.get("date_debut"))
        end_year = clean_int(row.get("date_fin"))
        description = clean_str(row.get("description"))
        funding = clean_str(row.get("financement"))
        pi_member = excel_id_to_member.get(row.get("investigateur_principal_id"))

        if project is None:
            slug = next_unique_slug(slugify(title)[:180], existing_slugs)
            project = Project(
                slug=slug,
                code=code,
                category=category,
                title=title,
                description=description,
                project_status=project_status,
                start_year=start_year,
                end_year=end_year,
                funding=funding,
                coordinator_member_id=pi_member.id if pi_member else None,
                coordinator_name=f"{pi_member.first_name} {pi_member.last_name}" if pi_member else None,
                status="confirmed",
            )
            db.add(project)
            db.flush()
            created += 1
            if code:
                existing_by_code[code] = project
        else:
            project.category = project.category or category
            project.project_status = project.project_status or project_status
            project.description = project.description or description
            project.funding = project.funding or funding
            updated += 1

        excel_id_to_project[row.get("id")] = project

    db.flush()
    print(f"Projects: created {created}, updated {updated}.")
    return excel_id_to_project


def import_project_members(
    db, link_rows: list[dict], excel_id_to_project: dict[str, Project], excel_id_to_member: dict[str, Member]
) -> None:
    pairs = {
        (project.id, member.id)
        for row in link_rows
        if (project := excel_id_to_project.get(row.get("projet_id")))
        and (member := excel_id_to_member.get(row.get("membre_id")))
    }
    if not pairs:
        return
    stmt = pg_insert(project_members_table).values(
        [{"project_id": pid, "member_id": mid} for pid, mid in pairs]
    ).on_conflict_do_nothing()
    db.execute(stmt)
    print(f"Project members: linked {len(pairs)} project/member pairs.")


# ---------------------------------------------------------------------------
# Events -> News (same demo/synthetic caveat as projects). Events used to be
# its own resource; it's now merged into News under spec Table 15's fixed
# category taxonomy (see models.News.CATEGORIES), so these rows land in the
# `news` table with `location`/`organizers`/`speaker` folded into `content`
# since News has no dedicated columns for them.
# ---------------------------------------------------------------------------

def _join(*parts: str | None) -> str | None:
    cleaned = [p.strip().rstrip(".") for p in parts if p and p.strip()]
    return ". ".join(cleaned) or None


def import_events(db, rows: list[dict]) -> dict[str, News]:
    unknown_categories = {row.get("categorie") for row in rows} - set(EVENT_CATEGORY_MAP) - {None, ""}
    if unknown_categories:
        raise SystemExit(f"Unknown event categorie values, update EVENT_CATEGORY_MAP: {unknown_categories}")

    existing_keys = {(n.title.strip().casefold(), n.news_date) for n in db.query(News).all()}
    existing_slugs = {s for (s,) in db.query(News.slug).filter(News.slug.isnot(None)).all()}

    excel_id_to_news: dict[str, News] = {}
    created = skipped = 0

    for row in rows:
        title = clean_str(row.get("titre"))
        event_date = excel_serial_to_date(row.get("date_debut"))
        if not title or event_date is None:
            continue
        key = (title.casefold(), event_date)
        if key in existing_keys:
            skipped += 1
            continue

        end_date = excel_serial_to_date(row.get("date_fin"))
        if end_date == event_date:
            end_date = None
        location = clean_str(row.get("lieu")) or "—"
        category = EVENT_CATEGORY_MAP.get(row.get("categorie"), "general")
        excerpt = clean_str(row.get("extrait"))
        content = _join(excerpt, f"Location: {location}", "Organizers: MEDIATRON")

        slug = next_unique_slug(slugify(title)[:180], existing_slugs)
        news = News(
            slug=slug,
            title=title,
            category=category,
            news_date=event_date,
            end_date=end_date,
            excerpt=excerpt,
            content=content,
            status="confirmed",
        )
        db.add(news)
        db.flush()
        existing_keys.add(key)
        excel_id_to_news[row.get("id")] = news
        created += 1

    db.flush()
    print(f"Events (as News): created {created}, skipped {skipped} already present.")
    return excel_id_to_news


def import_event_members(
    db, link_rows: list[dict], excel_id_to_news: dict[str, News], excel_id_to_member: dict[str, Member]
) -> None:
    pairs = {
        (news.id, member.id)
        for row in link_rows
        if (news := excel_id_to_news.get(row.get("manifestation_id")))
        and (member := excel_id_to_member.get(row.get("membre_id")))
    }
    if not pairs:
        return
    stmt = pg_insert(news_members_table).values(
        [{"news_id": nid, "member_id": mid} for nid, mid in pairs]
    ).on_conflict_do_nothing()
    db.execute(stmt)
    print(f"News members: linked {len(pairs)} news/member pairs.")


def main() -> None:
    xlsx_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX_PATH
    if not xlsx_path.exists():
        raise SystemExit(
            f"Excel file not found: {xlsx_path}\n"
            f"Usage: python scripts/import_scopus_export.py <path-to-xlsx>"
        )

    wb = openpyxl.load_workbook(xlsx_path, data_only=True, read_only=True)
    member_rows = read_sheet(wb["memebre_postgres"])
    pub_rows = read_sheet(wb["publication_postgres"])
    pub_author_rows = read_sheet(wb["publication_membre_postgres"])
    project_rows = read_sheet(wb["projet_postgres"])
    project_member_rows = read_sheet(wb["projet_membre_postgres"])
    event_rows = read_sheet(wb["manifestation_postgres"])
    event_member_rows = read_sheet(wb["manifestation_membre_postgres"])
    wb.close()

    member_rows_by_id = {row.get("id"): row for row in member_rows}

    db = SessionLocal()
    try:
        excel_id_to_member = import_members(db, member_rows)
        enrich_phd_profiles(db, member_rows, excel_id_to_member)

        excel_id_to_pub = import_publications(db, pub_rows)
        import_publication_authors(db, pub_author_rows, excel_id_to_pub, excel_id_to_member, member_rows_by_id)

        excel_id_to_project = import_projects(db, project_rows, excel_id_to_member)
        import_project_members(db, project_member_rows, excel_id_to_project, excel_id_to_member)

        excel_id_to_event_news = import_events(db, event_rows)
        import_event_members(db, event_member_rows, excel_id_to_event_news, excel_id_to_member)

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
