"""Adds roster entries that the main seed script does not create, because the
upstream source lists no email address for them and `members.email` is NOT
NULL UNIQUE. Placeholder emails follow the firstname.lastname@supcom.tn
pattern; they are flagged for the Lab Head to correct once the real addresses
are known.

Demonstrates the reconciliation path used when two partial rosters have to be
merged without creating duplicate profiles.

Idempotent - matches by email like seed_members.py, safe to re-run:

    python scripts/seed_missing_mediatron_members.py

NOTE - This public repository ships SYNTHETIC data. Every name and email
address below is generated; none of it corresponds to a real person.
"""

import re
import sys
import unicodedata
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def slugify(text: str) -> str:
    text = text.lower()
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")


from app.db import SessionLocal  # noqa: E402
from app.models import Member  # noqa: E402

GRADE_TO_CATEGORY = {
    "Professeur": "professor",
    "Maitre de Conference": "associate_professor",
    "Maitre-assistant": "assistant_professor",
    "Assistant": "assistant_professor",
    "Postdoctorant": "doctor",
    "Doctorant": "phd_student",
}

# (first_name, last_name, email, grade)
NEW_MEMBERS: list[tuple[str, str, str, str | None]] = [
    ("Fares", "Rekik", "fares.rekik@supcom.tn", "Assistant"),
    ("Lamia", "Ferchichi", "lamia.ferchichi@supcom.tn", "Assistant"),
    ("Fares", "Daoud", "fares.daoud@supcom.tn", "Assistant"),
    ("Hatem", "Bahri", "hatem.bahri@supcom.tn", "Associate Professor"),
    ("Amira", "Mabrouk", "amira.mabrouk@supcom.tn", None),
    ("Amira", "Khelifi", "amira.khelifi@supcom.tn", "Assistant"),
    ("Takoua", "Chebbi", "takoua.chebbi@supcom.tn", None),
    ("Salma", "Gharbi", "salma.gharbi@supcom.tn", "Assistant Professor"),
    ("Hamza", "Rekik", "hamza.rekik@supcom.tn", None),
    ("Manel", "Bahri", "manel.bahri@supcom.tn", "Engineer"),
    ("Nader", "Dachraoui", "nader.dachraoui@supcom.tn", "Engineer"),
    ("Seif", "Lahmar", "seif.lahmar@supcom.tn", "Engineer"),
    ("Nourhene", "Naffeti", "nourhene.naffeti@supcom.tn", "Associate Professor"),
    ("Nizar", "Chaabane", "nizar.chaabane@supcom.tn", "Assistant"),
    ("Jalel", "Haddad", "jalel.haddad@supcom.tn", None),
    ("Zahra", "Hammami", "zahra.hammami@supcom.tn", "Associate Professor"),
    ("Wided", "Lahmar", "wided.lahmar@supcom.tn", "Assistant"),
    ("Farah", "Chaabane", "farah.chaabane@supcom.tn", "Assistant"),
    # a PhD student absent from the main roster, exercising the
    # passport-instead-of-national-id branch below
    ("Rivo", "Andriana", "rivo.andriana@supcom.tn", "PhD Student"),
]

# Placeholder-email members whose real address is unknown — surfaced in the
# admin UI (and to the Lab Head) so they get corrected rather than silently
# trusted as real contact info.
PLACEHOLDER_EMAIL_NOTE = "Email provisoire (prenom.nom@supcom.tn) - a verifier/corriger par le Lab Head."

PHD_DETAILS = {
    # Synthetic: the passport_number below is a placeholder, not a real
    # identity-document number.
    "rivo.andriana@supcom.tn": dict(
        thesis_title="Admission control for real-time network services",
        director_name="Nourhene Mabrouk",
        nationality="Tunisian",
        passport_number="XX900001",
        first_enrollment_year=2022,
    ),
}


def main() -> None:
    db = SessionLocal()
    try:
        existing = {m.email.casefold() for m in db.query(Member.email).all()}
        existing_slugs = {s for (s,) in db.query(Member.slug).filter(Member.slug.isnot(None)).all()}

        created = 0
        for first_name, last_name, email, grade in NEW_MEMBERS:
            if email.casefold() in existing:
                continue
            slug = base_slug = slugify(f"{first_name} {last_name}")
            n = 2
            while slug in existing_slugs:
                slug = f"{base_slug}-{n}"
                n += 1
            existing_slugs.add(slug)

            member = Member(
                first_name=first_name,
                last_name=last_name,
                slug=slug,
                email=email,
                grade=grade,
                category=GRADE_TO_CATEGORY.get(grade) if grade else None,
                institution="SUP'COM",
                status="confirmed",
                bio=PLACEHOLDER_EMAIL_NOTE,
            )
            details = PHD_DETAILS.get(email.casefold())
            if details:
                member.thesis_title = details["thesis_subject"] if "thesis_subject" in details else details.get("thesis_title")
                member.thesis_director_name = details.get("director_name")
                member.nationality = details.get("nationality")
                member.passport_number = details.get("passport_number")
                member.thesis_first_enrollment_year = details.get("first_enrollment_year")
                # The placeholder-email note still applies here: the enrolment
                # details come from a separate source than the address, so the
                # email stays flagged for correction even when the rest is set.
            db.add(member)
            existing.add(email.casefold())
            created += 1

        db.commit()
        print(f"Inserted {created} members ({len(NEW_MEMBERS) - created} already present).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
