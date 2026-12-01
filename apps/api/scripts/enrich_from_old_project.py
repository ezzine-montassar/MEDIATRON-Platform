"""Enrich already-imported members and PhD profiles from two supplementary
sheets next to this script:

- `member_profile_enrichment.csv` — bio, LinkedIn, Google Scholar and
  self-described research axes, as collected through a member information
  form.
- `phd_student_enrichment.csv` — thesis subjects and co-supervisors.

Fill-only-if-empty everywhere: this only adds information that is missing,
and never overwrites the more authoritative roster-sourced fields with
self-reported form answers.

Run once:

    python scripts/enrich_from_old_project.py

NOTE — This public repository ships SYNTHETIC enrichment sheets; see
data/README.md.
"""

import csv
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.db import SessionLocal  # noqa: E402
from app.models import Member  # noqa: E402

DATA_DIR = Path(__file__).resolve().parent / "data"
MEMBER_CSV = DATA_DIR / "member_profile_enrichment.csv"
PHD_CSV = DATA_DIR / "phd_student_enrichment.csv"


def norm_name(*parts: str) -> str:
    return re.sub(r"\s+", "", "".join(parts)).casefold()


def parse_interests(text: str) -> list[str]:
    if not text:
        return []
    parts = re.split(r"[;\n]+", text) if (";" in text or "\n" in text) else [text]
    return [p.strip(" -\t") for p in parts if p.strip(" -\t")]


def main() -> None:
    db = SessionLocal()
    try:
        by_name: dict[str, Member] = {}
        for m in db.query(Member).all():
            by_name[norm_name(m.first_name, m.last_name)] = m
            by_name[norm_name(m.last_name, m.first_name)] = m

        member_matched = member_unmatched = member_fields_filled = 0
        with open(MEMBER_CSV, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                member = by_name.get(norm_name(row["first_name"], row["last_name"]))
                if member is None:
                    member_unmatched += 1
                    continue
                member_matched += 1

                if not member.bio and row["bio"]:
                    member.bio = row["bio"]
                    member_fields_filled += 1
                if not member.linkedin_url and row["linkedin_url"]:
                    member.linkedin_url = row["linkedin_url"]
                    member_fields_filled += 1
                if not member.google_scholar_url and row["google_scholar_url"]:
                    member.google_scholar_url = row["google_scholar_url"]
                    member_fields_filled += 1
                if not member.phone and row["phone_only"]:
                    member.phone = row["phone_only"]
                    member_fields_filled += 1
                if not member.research_interests and row["research_axes"]:
                    member.research_interests = parse_interests(row["research_axes"])
                    member_fields_filled += 1

        phd_matched = phd_unmatched = phd_created = phd_fields_filled = 0
        with open(PHD_CSV, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                member = by_name.get(norm_name(row["first_name"], row["last_name"]))
                if member is None:
                    phd_unmatched += 1
                    continue
                phd_matched += 1

                if not member.thesis_title and row["thesis_topic"]:
                    member.thesis_title = row["thesis_topic"]
                    phd_created += 1
                if not member.thesis_director_name and row["supervisor_first"]:
                    member.thesis_director_name = f"{row['supervisor_first']} {row['supervisor_last']}".strip()
                    phd_fields_filled += 1
                if not member.thesis_co_director_name and row["co_supervisor"]:
                    member.thesis_co_director_name = row["co_supervisor"]
                    member.thesis_is_cotutelle = True
                    phd_fields_filled += 1

        db.commit()
        print(f"Members: matched {member_matched}, unmatched {member_unmatched}, fields filled {member_fields_filled}.")
        print(
            f"PhD profiles: matched {phd_matched}, unmatched {phd_unmatched}, "
            f"created {phd_created}, fields filled {phd_fields_filled}."
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
