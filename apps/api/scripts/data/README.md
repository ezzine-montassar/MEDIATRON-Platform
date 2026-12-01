# Synthetic data

Every CSV in this directory is **generated**. No row corresponds to a real person,
a real publication or a real identifier.

| File | Rows | What it feeds |
|---|---|---|
| `member_profile_enrichment.csv` | 18 | `enrich_from_old_project.py` — optional profile fields (grade, research axes, bio, links) |
| `phd_student_enrichment.csv` | 11 | `enrich_from_old_project.py` — thesis topic, supervisor, enrolment year |
| `scopus_publications.csv` | 180 | `seed_publications.py` — publication records |
| `scopus_publication_author_links.csv` | 381 | `seed_publications.py` — publication ↔ member links |
| `rag_eval_set.yaml` | 12 cases | `eval_rag.py` — golden retrieval evaluation set |

The column layouts match what a real Scopus export and the real enrichment sheets look like,
so the import, enrichment and evaluation code paths exercise exactly the same shapes they do
in production.

A few deliberate choices:

- **DOIs use the `10.5555/` prefix**, the conventional placeholder range, so no generated
  record can resolve to a real paper.
- **Identity fields are obviously fake.** Where the schema carries `national_id` or
  `passport_number`, the seeded values are sequential placeholders (`9000000x`, `XX1000xx`).
  Real identity-document numbers must never enter this repository.
- **Volume is representative, not exhaustive** — 180 publications rather than a full lab
  back-catalogue. Enough to exercise pagination, search, filtering and the RAG index.

The production deployment loads the real roster and the real publication export from a
private source outside this repository.
