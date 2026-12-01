"""Publication open-access full-text URL

Adds `publications.oa_url` — a known free full-text location for a
publication whose PDF we don't (or can't legally) self-host. Populated by
scripts/backfill_publication_pdfs.py from OpenAlex / Unpaywall, and editable
by hand in the Lab Head publication form. The public detail page falls back
to this (then to the DOI, then Scopus/OpenAlex) so every publication page
always offers a working "Read full text" action instead of a dead
"coming soon" button.

Revision ID: 0029
Revises: 0028
Create Date: 2026-08-29

"""
from alembic import op

revision = "0029"
down_revision = "0028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE publications ADD COLUMN IF NOT EXISTS oa_url TEXT")


def downgrade() -> None:
    op.execute("ALTER TABLE publications DROP COLUMN IF EXISTS oa_url")
