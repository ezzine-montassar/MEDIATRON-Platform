"""Publication discovery — live progress + per-author match confidence

Follow-up to 0016, after the first real run surfaced three usability gaps
(reported by the Lab Head): the run summary gave no insight into *what* the
job was doing while it ran, there was no way to tell which discovered
authors were matched confidently (via ORCID) vs. more loosely (name +
institution search, used for the ~all members who don't have an ORCID on
file), and there was no link back to the source page to verify a discovered
publication before approving it.

`publication_discovery_runs.current_step` / `.log` give the Lab Head UI
something to poll and render while a run is in progress (which member is
being looked up, what was found). `publication_authors.match_confidence`
records how a *system*-discovered internal author was identified, so the
review UI can flag lower-confidence rows for extra scrutiny — null for
every author added through the normal manual/member-submitted flow, which
never had this ambiguity to begin with.

Revision ID: 0017
Revises: 0016
Create Date: 2026-08-21

"""
from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE publication_discovery_runs ADD COLUMN IF NOT EXISTS current_step TEXT"
    )
    op.execute(
        "ALTER TABLE publication_discovery_runs ADD COLUMN IF NOT EXISTS log JSONB NOT NULL DEFAULT '[]'"
    )
    op.execute(
        "ALTER TABLE publication_authors ADD COLUMN IF NOT EXISTS match_confidence TEXT "
        "CHECK (match_confidence IN ('orcid','name'))"
    )

    # Backfill the very first real run (2026-08-21): every one of its
    # internal authors was necessarily matched via the name+institution
    # fallback, since not a single member had an ORCID on file at the time —
    # confirmed by querying the run's own data before writing this migration.
    op.execute(
        """
        UPDATE publication_authors pa
        SET match_confidence = 'name'
        FROM publications p
        WHERE pa.publication_id = p.id
          AND p.initiated_role = 'system'
          AND pa.is_internal = true
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE publication_authors DROP COLUMN IF EXISTS match_confidence")
    op.execute("ALTER TABLE publication_discovery_runs DROP COLUMN IF EXISTS log")
    op.execute("ALTER TABLE publication_discovery_runs DROP COLUMN IF EXISTS current_step")
