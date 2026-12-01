"""Partner institutions (Lab Head managed, shown on the About page)

The Lab Head asked for a dedicated directory of partner institutions —
name, logo, a description of the institution, a description of the
partnership, and social/web links — managed directly from the Lab Head
dashboard, distinct from the free-text `projects.partners` array already
used per-project.

Revision ID: 0022
Revises: 0021
Create Date: 2026-08-25

"""
from alembic import op

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE partner_institutions (
            id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name                     TEXT NOT NULL,
            logo_media_id            UUID REFERENCES media(id),
            website_url              TEXT,
            partner_description      TEXT,
            partnership_description  TEXT,
            social_links             JSONB NOT NULL DEFAULT '{}',

            status         TEXT NOT NULL DEFAULT 'confirmed'
                             CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
            pending_data   JSONB,
            initiated_by   UUID REFERENCES users(id),
            initiated_role TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
            reviewed_by    UUID REFERENCES users(id),
            reviewed_at    TIMESTAMPTZ,

            created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS partner_institutions")
