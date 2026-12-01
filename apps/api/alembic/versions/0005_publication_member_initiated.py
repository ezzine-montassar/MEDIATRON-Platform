"""allow initiated_role='member' on publications (self-service submissions)

Every other resource stays admin/chef_labo-only — this is specifically for
members adding their own publications from their dashboard.

Revision ID: 0005
Revises: 0004
Create Date: 2026-07-30

"""
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

OLD_CHECK = "initiated_role IN ('admin', 'chef_labo')"
NEW_CHECK = "initiated_role IN ('admin', 'chef_labo', 'member')"


def upgrade() -> None:
    op.drop_constraint("publications_initiated_role_check", "publications", type_="check")
    op.create_check_constraint("publications_initiated_role_check", "publications", NEW_CHECK)


def downgrade() -> None:
    op.drop_constraint("publications_initiated_role_check", "publications", type_="check")
    op.create_check_constraint("publications_initiated_role_check", "publications", OLD_CHECK)
