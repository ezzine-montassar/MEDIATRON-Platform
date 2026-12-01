"""Project publications & deliverables (real files)

Spec's Research Projects detail page (Table 12) needs two blocks that didn't
exist: an "Associated Publications" list (linked manually by a User or the
Head of Lab, sorted by year) and PDF "Deliverables" with title/type/upload
date. 0019 added `deliverables` as a plain TEXT[] as a stopgap — replaced
here with a real one-to-many table backed by `media`, mirroring
`news_attachments` (0020).

Revision ID: 0025
Revises: 0024
Create Date: 2026-08-26

"""
from alembic import op

revision = "0025"
down_revision = "0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE projects DROP COLUMN IF EXISTS deliverables")

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS project_deliverables (
            id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            media_id   UUID NOT NULL REFERENCES media(id),
            title      TEXT NOT NULL,
            doc_type   TEXT NOT NULL CHECK (doc_type IN ('report','poster','presentation','other')),
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS project_publications (
            project_id          UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            publication_id      UUID NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
            linked_by_member_id UUID REFERENCES members(id),
            created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (project_id, publication_id)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS project_publications")
    op.execute("DROP TABLE IF EXISTS project_deliverables")
    op.execute("ALTER TABLE projects ADD COLUMN IF NOT EXISTS deliverables TEXT[] NOT NULL DEFAULT '{}'")
