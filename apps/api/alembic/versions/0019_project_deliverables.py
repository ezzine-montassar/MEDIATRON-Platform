"""Project deliverables

Spec's Research Projects section lists Deliverables as a required field on
the project detail page — there was nowhere to store it. Added as a plain
text array alongside the existing `partners`/`tags` columns, same shape.

Revision ID: 0019
Revises: 0018
Create Date: 2026-08-25

"""
from alembic import op

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE projects ADD COLUMN IF NOT EXISTS deliverables TEXT[] NOT NULL DEFAULT '{}'")


def downgrade() -> None:
    op.execute("ALTER TABLE projects DROP COLUMN IF EXISTS deliverables")
