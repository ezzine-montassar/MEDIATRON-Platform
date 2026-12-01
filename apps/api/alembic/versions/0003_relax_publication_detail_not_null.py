"""relax NOT NULL on publication detail fields bulk imports won't have

Revision ID: 0003
Revises: 0002
Create Date: 2026-07-29

"""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

_CHANGES = [
    ("publication_journal_details", "volume"),
    ("publication_conference_details", "publisher_link"),
    ("publication_conference_details", "edition"),
    ("publication_book_details", "publisher"),
    ("publication_book_details", "edition"),
    ("publication_book_details", "isbn_issn"),
]


def upgrade() -> None:
    for table, column in _CHANGES:
        op.alter_column(table, column, nullable=True)


def downgrade() -> None:
    for table, column in _CHANGES:
        op.alter_column(table, column, nullable=False)
