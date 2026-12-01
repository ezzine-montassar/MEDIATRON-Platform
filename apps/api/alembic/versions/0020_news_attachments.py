"""News attachments (multiple, beyond the single document_media_id slot)

Spec's News detail page lists "attachments" (plural) — News only had a
single document_media_id slot. Added a proper one-to-many table instead of
a second/third singular column.

Revision ID: 0020
Revises: 0019
Create Date: 2026-08-25

"""
from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS news_attachments (
            id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            news_id    UUID NOT NULL REFERENCES news(id) ON DELETE CASCADE,
            media_id   UUID NOT NULL REFERENCES media(id),
            label      TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS news_attachments")
