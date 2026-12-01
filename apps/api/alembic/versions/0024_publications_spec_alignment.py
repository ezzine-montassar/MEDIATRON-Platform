"""Publications-page spec alignment: 4 real types, conference classification, author affiliation

Gap-analysis against the Publications-page spec (report Section 3.4 / Table 9
& 10) found the type taxonomy didn't match what's asked for:

1. `publications.type` becomes exactly the spec's four values — Journal /
   Conference / Book Chapter / Preprint — instead of
   ('journal','conference_chapter','book','patent'). 'conference_chapter' was
   doing double duty for both real conference papers and book chapters (Scopus
   import quirk); the rows that are actually book chapters, listed by DOI
   below, are moved to 'book_chapter', the rest of that bucket becomes
   'conference'. The
   legacy 'book' value had zero rows and is renamed to 'book_chapter' for
   consistency. 'patent' (also zero rows — never asked for in the spec) is
   renamed to 'preprint'; publication_patent_details is dropped along with it.

2. `publication_conference_details.source_name` is renamed to
   `conference_name` (Table 9's actual field name) and a `classification`
   column (A/B/C) is added — Table 9 requires a conference ranking distinct
   from the journal quartile.

3. `publication_authors.affiliation` is added — Table 9's "Author affiliation"
   field (institution per author, for filtering/reporting, not shown publicly).

Revision ID: 0024
Revises: 0023
Create Date: 2026-08-26

"""
import sqlalchemy as sa
from alembic import op

revision = "0024"
down_revision = "0023"
branch_labels = None
depends_on = None

# The known book chapters among the imported "conference_chapter" rows —
# everything else in that bucket is an actual conference paper. A bibliographic
# export cannot tell the two apart, so the list is maintained by hand.
_BOOK_CHAPTER_DOIS = [
    "10.5555/synthetic.2022.0002",
    "10.5555/synthetic.2020.0025",
    "10.5555/synthetic.2021.0047",
    "10.5555/synthetic.2025.0072",
    "10.5555/synthetic.2025.0094",
    "10.5555/synthetic.2025.0112",
    "10.5555/synthetic.2023.0127",
    "10.5555/synthetic.2019.0145",
]


def upgrade() -> None:
    op.drop_constraint("publications_type_check", "publications", type_="check")

    conn = op.get_bind()
    conn.execute(
        sa.text("UPDATE publications SET type = 'book_chapter' WHERE doi = ANY(:dois)"),
        {"dois": _BOOK_CHAPTER_DOIS},
    )
    conn.execute(sa.text("UPDATE publications SET type = 'conference' WHERE type = 'conference_chapter'"))
    conn.execute(sa.text("UPDATE publications SET type = 'book_chapter' WHERE type = 'book'"))
    conn.execute(sa.text("UPDATE publications SET type = 'preprint' WHERE type = 'patent'"))

    op.create_check_constraint(
        "publications_type_check", "publications", "type IN ('journal','conference','book_chapter','preprint')"
    )

    op.alter_column("publication_conference_details", "source_name", new_column_name="conference_name")
    op.add_column("publication_conference_details", sa.Column("classification", sa.Text(), nullable=True))
    op.create_check_constraint(
        "publication_conference_details_classification_check",
        "publication_conference_details",
        "classification IN ('A','B','C')",
    )

    # The 8 rows just reclassified to 'book_chapter' above still have their
    # old publication_conference_details row (source data has no separate
    # "book title" field — conference_name doubled as the parent book's
    # title for these) — move that into publication_book_details.publisher,
    # same field this type maps Scopus's source_title onto elsewhere, and
    # drop the now-mismatched conference detail row.
    conn.execute(
        sa.text(
            """
            INSERT INTO publication_book_details (publication_id, year, publisher)
            SELECT c.publication_id, COALESCE(EXTRACT(YEAR FROM p.publication_date)::int, EXTRACT(YEAR FROM now())::int), c.conference_name
            FROM publication_conference_details c
            JOIN publications p ON p.id = c.publication_id
            WHERE p.type = 'book_chapter'
            """
        )
    )
    conn.execute(
        sa.text(
            """
            DELETE FROM publication_conference_details
            WHERE publication_id IN (SELECT id FROM publications WHERE type = 'book_chapter')
            """
        )
    )

    op.add_column("publication_authors", sa.Column("affiliation", sa.Text(), nullable=True))

    op.drop_table("publication_patent_details")


def downgrade() -> None:
    op.create_table(
        "publication_patent_details",
        sa.Column("publication_id", sa.dialects.postgresql.UUID(as_uuid=True), sa.ForeignKey("publications.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("reference", sa.Text(), nullable=False),
        sa.Column("patent_type", sa.Text(), nullable=False),
    )
    op.create_check_constraint(
        "publication_patent_details_patent_type_check",
        "publication_patent_details",
        "patent_type IN ('Innorpi','PCT')",
    )

    op.drop_column("publication_authors", "affiliation")

    # Move the 8 known book-chapter rows' details back into
    # publication_conference_details.source_name before that table loses its
    # 'book_chapter' rows to the blanket type rename below.
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            INSERT INTO publication_conference_details (publication_id, conference_name)
            SELECT b.publication_id, b.publisher
            FROM publication_book_details b
            JOIN publications p ON p.id = b.publication_id
            WHERE p.doi = ANY(:dois)
            """
        ),
        {"dois": _BOOK_CHAPTER_DOIS},
    )
    conn.execute(
        sa.text(
            """
            DELETE FROM publication_book_details
            WHERE publication_id IN (SELECT id FROM publications WHERE doi = ANY(:dois))
            """
        ),
        {"dois": _BOOK_CHAPTER_DOIS},
    )

    op.drop_constraint(
        "publication_conference_details_classification_check", "publication_conference_details", type_="check"
    )
    op.drop_column("publication_conference_details", "classification")
    op.alter_column("publication_conference_details", "conference_name", new_column_name="source_name")

    op.drop_constraint("publications_type_check", "publications", type_="check")
    conn.execute(sa.text("UPDATE publications SET type = 'patent' WHERE type = 'preprint'"))
    conn.execute(sa.text("UPDATE publications SET type = 'conference_chapter' WHERE type IN ('conference','book_chapter')"))
    op.create_check_constraint(
        "publications_type_check", "publications", "type IN ('journal','conference_chapter','book','patent')"
    )
