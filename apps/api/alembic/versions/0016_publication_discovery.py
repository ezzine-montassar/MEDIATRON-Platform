"""Publication discovery (free-API cron) — sources + run history

Adds the two tables backing the automated publication-discovery job (see
app/publication_discovery.py): `publication_sources` records provenance
links from external bibliographic APIs (OpenAlex, Crossref) so the same
paper found on several platforms doesn't get duplicated — one Publication
row can have several source rows instead. `publication_discovery_runs`
tracks each execution (manual trigger or the 6-month auto cron) for the
Lab Head status panel and for the scheduler to compute the next due date
across process restarts.

Also widens `publications.initiated_role` to accept 'system', since
discovered publications are created by the job itself rather than by a
logged-in user, while still going through the normal pending_add review.

Revision ID: 0016
Revises: 0015
Create Date: 2026-08-20

"""
from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None

OLD_INITIATED_ROLE_CHECK = "initiated_role IN ('admin', 'lab_head', 'member')"
NEW_INITIATED_ROLE_CHECK = "initiated_role IN ('admin', 'lab_head', 'member', 'system')"


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE publication_sources (
            id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            publication_id UUID NOT NULL REFERENCES publications(id),
            source_name    TEXT NOT NULL CHECK (source_name IN ('openalex','crossref')),
            source_url     TEXT NOT NULL,
            external_id    TEXT NOT NULL,
            created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
            UNIQUE (source_name, external_id)
        )
        """
    )
    op.execute("CREATE INDEX idx_publication_sources_publication ON publication_sources (publication_id)")

    op.execute(
        """
        CREATE TABLE publication_discovery_runs (
            id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            status               TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed')),
            triggered_by         UUID REFERENCES users(id),
            started_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
            finished_at          TIMESTAMPTZ,
            members_scanned      INTEGER NOT NULL DEFAULT 0,
            candidates_found     INTEGER NOT NULL DEFAULT 0,
            publications_created INTEGER NOT NULL DEFAULT 0,
            duplicates_skipped   INTEGER NOT NULL DEFAULT 0,
            errors               JSONB NOT NULL DEFAULT '[]'
        )
        """
    )

    op.drop_constraint("publications_initiated_role_check", "publications", type_="check")
    op.create_check_constraint("publications_initiated_role_check", "publications", NEW_INITIATED_ROLE_CHECK)


def downgrade() -> None:
    op.drop_constraint("publications_initiated_role_check", "publications", type_="check")
    op.create_check_constraint("publications_initiated_role_check", "publications", OLD_INITIATED_ROLE_CHECK)

    op.execute("DROP TABLE IF EXISTS publication_discovery_runs")
    op.execute("DROP TABLE IF EXISTS publication_sources")
