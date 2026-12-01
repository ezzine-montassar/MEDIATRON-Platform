"""add first_name/last_name to users for accounts with no linked member

A chef_labo-created admin account may not correspond to any lab member (e.g.
school administrative staff) — there is then no `members` row to pull a
display name from, so `users` needs its own optional name columns as a
fallback.

Revision ID: 0006
Revises: 0005
Create Date: 2026-08-02

"""
from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("first_name", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("last_name", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "last_name")
    op.drop_column("users", "first_name")
