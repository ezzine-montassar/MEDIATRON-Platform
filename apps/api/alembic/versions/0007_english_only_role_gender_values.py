"""rename chef_labo role to lab_head; translate gender values to English

Pure vocabulary change, no behavior differs (the app code was renamed in the
same change): the 'chef_labo' role/initiated_role value becomes 'lab_head'
on users and every approval-workflow table, and members.gender values move
from French ('Femme'/'Homme') to English ('Female'/'Male').

publications.initiated_role keeps its extra 'member' allowance from 0005
(self-service submissions) — only the chef_labo -> lab_head rename applies
there, the same as everywhere else.

Each check constraint is dropped *before* the data UPDATE and recreated
*after* — Postgres validates every existing row against a CHECK the moment
it's (re)created, so updating first while the old constraint is still live
would reject the new value, and recreating the constraint before the UPDATE
would reject the still-old rows.

Revision ID: 0007
Revises: 0006
Create Date: 2026-08-04

"""
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

# publications has its own check (extra 'member' value from 0005), handled
# separately below.
INITIATED_ROLE_TABLES = [
    "members", "projects", "events", "theses",
    "habilitations", "conventions", "news", "positions",
]


def upgrade() -> None:
    op.drop_constraint("users_role_check", "users", type_="check")
    op.execute("UPDATE users SET role = 'lab_head' WHERE role = 'chef_labo'")
    op.create_check_constraint("users_role_check", "users", "role IN ('member', 'admin', 'lab_head')")

    for table in INITIATED_ROLE_TABLES:
        op.drop_constraint(f"{table}_initiated_role_check", table, type_="check")
        op.execute(f"UPDATE {table} SET initiated_role = 'lab_head' WHERE initiated_role = 'chef_labo'")
        op.create_check_constraint(f"{table}_initiated_role_check", table, "initiated_role IN ('admin', 'lab_head')")

    op.drop_constraint("publications_initiated_role_check", "publications", type_="check")
    op.execute("UPDATE publications SET initiated_role = 'lab_head' WHERE initiated_role = 'chef_labo'")
    op.create_check_constraint(
        "publications_initiated_role_check", "publications", "initiated_role IN ('admin', 'lab_head', 'member')"
    )

    op.drop_constraint("members_gender_check", "members", type_="check")
    op.execute("UPDATE members SET gender = 'Female' WHERE gender = 'Femme'")
    op.execute("UPDATE members SET gender = 'Male' WHERE gender = 'Homme'")
    op.create_check_constraint("members_gender_check", "members", "gender IN ('Female', 'Male')")


def downgrade() -> None:
    op.drop_constraint("members_gender_check", "members", type_="check")
    op.execute("UPDATE members SET gender = 'Femme' WHERE gender = 'Female'")
    op.execute("UPDATE members SET gender = 'Homme' WHERE gender = 'Male'")
    op.create_check_constraint("members_gender_check", "members", "gender IN ('Femme', 'Homme')")

    op.drop_constraint("publications_initiated_role_check", "publications", type_="check")
    op.execute("UPDATE publications SET initiated_role = 'chef_labo' WHERE initiated_role = 'lab_head'")
    op.create_check_constraint(
        "publications_initiated_role_check", "publications", "initiated_role IN ('admin', 'chef_labo', 'member')"
    )

    for table in reversed(INITIATED_ROLE_TABLES):
        op.drop_constraint(f"{table}_initiated_role_check", table, type_="check")
        op.execute(f"UPDATE {table} SET initiated_role = 'chef_labo' WHERE initiated_role = 'lab_head'")
        op.create_check_constraint(f"{table}_initiated_role_check", table, "initiated_role IN ('admin', 'chef_labo')")

    op.drop_constraint("users_role_check", "users", type_="check")
    op.execute("UPDATE users SET role = 'chef_labo' WHERE role = 'lab_head'")
    op.create_check_constraint("users_role_check", "users", "role IN ('member', 'admin', 'chef_labo')")
