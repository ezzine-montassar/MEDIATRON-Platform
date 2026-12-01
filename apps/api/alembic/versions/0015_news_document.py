"""News document attachment (PDF flyer extracted from a shared link)

Adds `news.document_media_id` — a second, independent media slot alongside
`image_media_id` (added in 0014), mirroring `publications.file_media_id` +
`publications.cover_image_media_id`'s dual-slot shape. Populated either by
an admin uploading a flyer directly (future) or, most commonly, by
POST /news/link-preview when a shared source_url links to a PDF instead of
exposing an og:image — see app/link_preview.py.

Revision ID: 0015
Revises: 0014
Create Date: 2026-08-20

"""
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS document_media_id UUID REFERENCES media(id)")


def downgrade() -> None:
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS document_media_id")
