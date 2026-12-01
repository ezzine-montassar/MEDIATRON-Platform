"""add source_name (conference/proceedings/book title) to publication_conference_details

The original form this table was modeled on didn't have a distinct
conference-name field, but real bibliographic data (e.g. a Scopus export)
always has one and it's needed to display where a paper was published.

Revision ID: 0004
Revises: 0003
Create Date: 2026-07-29

"""
import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("publication_conference_details", sa.Column("source_name", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("publication_conference_details", "source_name")
