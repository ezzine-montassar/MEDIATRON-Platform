"""Seed the demo roster plus PhD enrollment details. Run once against a
fresh/empty `members` table:

    python scripts/seed_members.py

Inserted directly (status='confirmed', no initiator) since this is an initial
data load, not an admin proposing a change through the approval workflow.

NOTE — This public repository ships a fully SYNTHETIC roster. Every name,
email address, thesis subject and identifier below is generated; none of it
corresponds to a real person. The production deployment loads the real roster
from a separate, private data source that is deliberately not part of this
repository.
"""

import re
import sys
import unicodedata
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def slugify(text: str) -> str:
    """Mirrors apps/web/lib/utils.ts's slugify() so member detail page URLs match."""
    text = text.lower()
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")

from app.db import SessionLocal  # noqa: E402
from app.models import Member  # noqa: E402

GRADE_TO_CATEGORY = {
    "Professor": "professor",
    "Associate Professor": "associate_professor",
    "Assistant Professor": "assistant_professor",
    "Assistant": "assistant_professor",
    "Postdoctoral Researcher": "doctor",
    "PhD Student": "phd_student",
    # "Engineer"/"Technologist" have no matching role in the spec's 5-role
    # table (Table 4) — left uncategorized, same as any other grade not in
    # this map.
}

DOMAIN_TO_INSTITUTION = {
    "isgb.ucar.tn": "ISG Bizerte",
    "insat.ucar.tn": "INSAT",
    "esen.tn": "ESEN",
    "nt-nsc.com": "NT-NSC",
}


def institution_for(email: str) -> str:
    domain = email.split("@")[-1].lower()
    return DOMAIN_TO_INSTITUTION.get(domain, "SUP'COM")


def category_for(grade: str | None) -> str | None:
    return GRADE_TO_CATEGORY.get(grade) if grade else None


# (first_name, last_name, email, grade)
ROSTER: list[tuple[str, str, str, str]] = [
    ("Lotfi", "Rekik", "lotfi.rekik@supcom.tn", "Professor"),
    ("Lotfi", "Ouali", "lotfi.ouali@supcom.tn", "Professor"),
    ("Oussama", "Khelifi", "oussama.khelifi@supcom.tn", "Professor"),
    ("Ghazi", "Haddad", "ghazi.haddad@supcom.tn", "Professor"),
    ("Seif", "Dridi", "seif.dridi@supcom.tn", "Professor"),
    ("Dhia", "Mejri", "dhia.mejri@supcom.tn", "Professor"),
    ("Nourhene", "Mabrouk", "nourhene.mabrouk@supcom.tn", "Professor"),
    ("Rahma", "Lahmar", "rahma.lahmar@supcom.tn", "Professor"),
    ("Lamia", "Chaabane", "lamia.chaabane@supcom.tn", "Associate Professor"),
    ("Bassem", "Khelifi", "bassem.khelifi@supcom.tn", "Associate Professor"),
    ("Syrine", "Toumi", "syrine.toumi@supcom.tn", "Associate Professor"),
    ("Khouloud", "Werghi", "khouloud.werghi@supcom.tn", "Assistant Professor"),
    ("Nada", "Bahri", "nada.bahri@supcom.tn", "Assistant Professor"),
    ("Rahma", "Sliti", "rahma.sliti@supcom.tn", "Assistant Professor"),
    ("Khalil", "Mabrouk", "khalil.mabrouk@supcom.tn", "Assistant Professor"),
    ("Lamia", "Belhaj", "lamia.belhaj@supcom.tn", "Assistant Professor"),
    ("Jihene", "Chaabane", "jihene.chaabane@supcom.tn", "Assistant Professor"),
    ("Chaima", "Daoud", "chaima.daoud@supcom.tn", "Assistant Professor"),
    ("Ghofrane", "Karoui", "ghofrane.karoui@supcom.tn", "Assistant Professor"),
    ("Bilel", "Tlili", "bilel.tlili@supcom.tn", "Assistant Professor"),
    ("Bassem", "Lahmar", "bassem.lahmar@supcom.tn", "Assistant Professor"),
    ("Thouraya", "Jebali", "thouraya.jebali@supcom.tn", "Assistant Professor"),
    ("Chaker", "Guesmi", "chaker.guesmi@supcom.tn", "Assistant Professor"),
    ("Lamia", "Bahri", "lamia.bahri@supcom.tn", "Assistant Professor"),
    ("Nizar", "Zouaoui", "nizar.zouaoui@supcom.tn", "Assistant Professor"),
    ("Boutheina", "Bouazizi", "boutheina.bouazizi@supcom.tn", "Assistant Professor"),
    ("Lotfi", "Riahi", "lotfi.riahi@supcom.tn", "Assistant Professor"),
    ("Issam", "Amri", "issam.amri@supcom.tn", "Assistant Professor"),
    ("Sabrine", "Guesmi", "sabrine.guesmi@supcom.tn", "Assistant Professor"),
    ("Syrine", "Lahmar", "syrine.lahmar@supcom.tn", "Assistant Professor"),
    ("Rami", "Riahi", "rami.riahi@supcom.tn", "Assistant Professor"),
    ("Nizar", "Tlili", "nizar.tlili@supcom.tn", "Technologist"),
    ("Nada", "Guesmi", "nada.guesmi@supcom.tn", "Technologist"),
    ("Syrine", "Hammami", "syrine.hammami@supcom.tn", "Assistant"),
    ("Salma", "Ouali", "salma.ouali@supcom.tn", "Assistant"),
    ("Thouraya", "Toumi", "thouraya.toumi@supcom.tn", "Assistant"),
    ("Jihene", "Dridi", "jihene.dridi@supcom.tn", "Assistant"),
    ("Farah", "Yahyaoui", "farah.yahyaoui@supcom.tn", "Assistant"),
    ("Yosmine", "Mabrouk", "yosmine.mabrouk@supcom.tn", "Postdoctoral Researcher"),
    ("Chaker", "Ouali", "chaker.ouali@supcom.tn", "Postdoctoral Researcher"),
    ("Dhia", "Bouazizi", "dhia.bouazizi@supcom.tn", "Postdoctoral Researcher"),
    ("Lamia", "Haddad", "lamia.haddad@supcom.tn", "Postdoctoral Researcher"),
    ("Dorra", "Zaied", "dorra.zaied@supcom.tn", "Postdoctoral Researcher"),
    ("Dhia", "Saidani", "dhia.saidani@supcom.tn", "Engineer"),
    ("Oussama", "Bahri", "oussama.bahri@supcom.tn", "Engineer"),
    ("Iheb", "Amri", "iheb.amri@supcom.tn", "Engineer"),
    ("Wided", "Naffeti", "wided.naffeti@supcom.tn", "Engineer"),
    ("Hiba", "Bouazizi", "hiba.bouazizi@supcom.tn", "Engineer"),
    ("Skander", "Rekik", "skander.rekik@supcom.tn", None),
    ("Yassine", "Saidani", "yassine.saidani@supcom.tn", "PhD Student"),
    ("Hiba", "Karoui", "hiba.karoui@supcom.tn", "PhD Student"),
    ("Rami", "Karoui", "rami.karoui@supcom.tn", "PhD Student"),
    ("Wassim", "Sliti", "wassim.sliti@supcom.tn", "PhD Student"),
    ("Iheb", "Lahmar", "iheb.lahmar@supcom.tn", "PhD Student"),
    ("Lamia", "Nasri", "lamia.nasri@supcom.tn", "PhD Student"),
    ("Jalel", "Oueslati", "jalel.oueslati@supcom.tn", "PhD Student"),
    ("Yosmine", "Gharbi", "yosmine.gharbi@supcom.tn", "PhD Student"),
    ("Rania", "Mansour", "rania.mansour@supcom.tn", "PhD Student"),
    ("Nader", "Jlassi", "nader.jlassi@supcom.tn", "PhD Student"),
    ("Sabrine", "Belhaj", "sabrine.belhaj@supcom.tn", "PhD Student"),
    ("Hatem", "Amri", "hatem.amri@supcom.tn", "PhD Student"),
    ("Wided", "Bahri", "wided.bahri@supcom.tn", "PhD Student"),
    ("Rania", "Naffeti", "rania.naffeti@supcom.tn", "PhD Student"),
    ("Salma", "Zaied", "salma.zaied@supcom.tn", "PhD Student"),
    ("Boutheina", "Bahri", "boutheina.bahri@supcom.tn", "PhD Student"),
    ("Cyrine", "Dridi", "cyrine.dridi@supcom.tn", "PhD Student"),
    ("Khouloud", "Lahmar", "khouloud.lahmar@supcom.tn", "PhD Student"),
    ("Wassim", "Chaabane", "wassim.chaabane@supcom.tn", "PhD Student"),
    ("Aminata", "Rakotomalala", "aminata.rakotomalala@supcom.tn", "PhD Student"),
    ("Aminata", "Sylla", "aminata.sylla@supcom.tn", "PhD Student"),
]

# email -> (thesis_subject, director_name, is_cotutelle, cotutelle_partner,
#           first_enrollment_date, nationality, national_id, passport_number, notes)
# Synthetic: the national_id / passport_number values below are sequential
# placeholders, not real identity-document numbers.
PHD_DETAILS: dict[str, dict] = {
    "yassine.saidani@supcom.tn": dict(
        thesis_subject="Protocol design for low-power wide-area networks",
        director_name="Nourhene Mabrouk", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2022, 9, 1), nationality="Tunisian",
        national_id="90000001", passport_number=None, notes=None,
    ),
    "hiba.karoui@supcom.tn": dict(
        thesis_subject="Machine learning applied to network fault prediction",
        director_name="Lamia Chaabane", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2022, 9, 1), nationality="Tunisian",
        national_id="90000002", passport_number=None, notes=None,
    ),
    "rami.karoui@supcom.tn": dict(
        thesis_subject="Security mechanisms for distributed sensor deployments",
        director_name="Dhia Mejri", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2022, 9, 1), nationality="Tunisian",
        national_id="90000003", passport_number=None, notes=None,
    ),
    "wassim.sliti@supcom.tn": dict(
        thesis_subject="Mobility management in heterogeneous access networks",
        director_name="Dhia Mejri", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2021, 9, 1), nationality="Tunisian",
        national_id="90000004", passport_number=None, notes=None,
    ),
    "iheb.lahmar@supcom.tn": dict(
        thesis_subject="Statistical anomaly detection in network telemetry",
        director_name="Seif Dridi", is_cotutelle=True, cotutelle_partner=None,
        first_enrollment_date=date(2023, 9, 1), nationality="Tunisian",
        national_id="90000005", passport_number=None, notes=None,
    ),
    "lamia.nasri@supcom.tn": dict(
        thesis_subject="Interference mitigation in dense cell deployments",
        director_name="Seif Dridi", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2022, 9, 1), nationality="Tunisian",
        national_id="90000006", passport_number=None, notes=None,
    ),
    "jalel.oueslati@supcom.tn": dict(
        thesis_subject="Performance evaluation of scheduling algorithms in cellular networks",
        director_name="Seif Dridi", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2023, 9, 1), nationality="Tunisian",
        national_id="90000007", passport_number=None, notes=None,
    ),
    "yosmine.gharbi@supcom.tn": dict(
        thesis_subject="Admission control for real-time network services",
        director_name="Rahma Lahmar", is_cotutelle=True, cotutelle_partner=None,
        first_enrollment_date=date(2021, 9, 1), nationality="Tunisian",
        national_id="90000008", passport_number=None, notes=None,
    ),
    "rania.mansour@supcom.tn": dict(
        thesis_subject="Energy efficiency in wireless access infrastructure",
        director_name="Ghazi Haddad", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2021, 9, 1), nationality="Tunisian",
        national_id="90000009", passport_number=None, notes=None,
    ),
    "nader.jlassi@supcom.tn": dict(
        thesis_subject="Automated configuration management for large networks",
        director_name="Dhia Mejri", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2023, 9, 1), nationality="Tunisian",
        national_id="90000010", passport_number=None, notes=None,
    ),
    "sabrine.belhaj@supcom.tn": dict(
        thesis_subject="Adaptive video streaming over variable-bandwidth links",
        director_name="Seif Dridi", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2025, 9, 1), nationality="Tunisian",
        national_id="90000011", passport_number=None, notes=None,
    ),
    "hatem.amri@supcom.tn": dict(
        thesis_subject="Modelling and simulation of wireless channel propagation",
        director_name="Nourhene Mabrouk", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2023, 9, 1), nationality="Tunisian",
        national_id="90000012", passport_number=None, notes=None,
    ),
    "wided.bahri@supcom.tn": dict(
        thesis_subject="Data compression techniques for constrained devices",
        director_name="Nourhene Mabrouk", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2025, 9, 1), nationality="Tunisian",
        national_id="90000013", passport_number=None, notes=None,
    ),
    "rania.naffeti@supcom.tn": dict(
        thesis_subject="Trust and reputation models for distributed systems",
        director_name="Lamia Chaabane", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2024, 9, 1), nationality="Tunisian",
        national_id="90000014", passport_number=None, notes=None,
    ),
    "salma.zaied@supcom.tn": dict(
        thesis_subject="Optimisation of caching strategies at the network edge",
        director_name="Nourhene Mabrouk", is_cotutelle=False, cotutelle_partner=None,
        first_enrollment_date=date(2022, 9, 1), nationality="Tunisian",
        national_id="90000015", passport_number=None, notes=None,
    ),
}


def main() -> None:
    db = SessionLocal()
    try:
        existing = {m.email for m in db.query(Member.email).all()}
        existing_slugs = {s for (s,) in db.query(Member.slug).filter(Member.slug.isnot(None)).all()}

        backfilled = 0
        for member in db.query(Member).filter(Member.slug.is_(None)).all():
            slug = base_slug = slugify(f"{member.first_name} {member.last_name}")
            n = 2
            while slug in existing_slugs:
                slug = f"{base_slug}-{n}"
                n += 1
            existing_slugs.add(slug)
            member.slug = slug
            backfilled += 1
        if backfilled:
            db.flush()

        created = 0
        for first_name, last_name, email, grade in ROSTER:
            if email in existing:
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
                category=category_for(grade),
                institution=institution_for(email),
                status="confirmed",
            )
            details = PHD_DETAILS.get(email)
            if details:
                member.national_id = details["national_id"]
                member.passport_number = details["passport_number"]
                member.nationality = details["nationality"]
            db.add(member)
            existing.add(email)
            created += 1
        db.flush()

        phd_updated = 0
        for email, details in PHD_DETAILS.items():
            member = db.query(Member).filter(Member.email == email).one_or_none()
            if member is None or member.thesis_title:
                continue
            member.thesis_title = details["thesis_subject"]
            member.thesis_director_name = details["director_name"]
            member.thesis_is_cotutelle = details["is_cotutelle"]
            if details["first_enrollment_date"]:
                member.thesis_first_enrollment_year = details["first_enrollment_date"].year
            phd_updated += 1
        db.commit()

        print(f"Backfilled slugs for {backfilled} existing members.")
        print(f"Inserted {created} members ({len(ROSTER) - created} already present).")
        print(f"Set thesis info on {phd_updated} PhD member records.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
