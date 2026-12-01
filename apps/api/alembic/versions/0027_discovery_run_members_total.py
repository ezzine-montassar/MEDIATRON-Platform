"""Publication discovery — record how many members a run scans

Adds `publication_discovery_runs.members_total` so the Lab Head panel can
render a real progress bar (`members_scanned / members_total`) while a run
is in flight, instead of guessing the denominator by parsing it out of the
`current_step` string. Existing rows are backfilled from `members_scanned`
(for a finished run the two are equal).

Revision ID: 0027
Revises: 0026
Create Date: 2026-08-28

"""
from alembic import op

revision = "0027"
down_revision = "0026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE publication_discovery_runs "
        "ADD COLUMN IF NOT EXISTS members_total INTEGER NOT NULL DEFAULT 0"
    )
    op.execute(
        "UPDATE publication_discovery_runs SET members_total = members_scanned "
        "WHERE members_total = 0 AND members_scanned > 0"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE publication_discovery_runs DROP COLUMN IF EXISTS members_total")
