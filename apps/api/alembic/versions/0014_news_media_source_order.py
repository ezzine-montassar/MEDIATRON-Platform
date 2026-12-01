"""News cover image, external source link, and homepage curation order

Adds `news.image_media_id` (same `media` table publications/members use),
`news.source_url` / `news.source_name` (for link-sharing an external
announcement — e.g. a partner institution's Facebook post or website page —
instead of writing a full local article), and `news.home_order` (nullable
position among the up-to-4 items curated for the homepage; NULL means "not
featured"). `content` is relaxed to nullable so a link-share can be just a
title + excerpt + source link with no local article body.

`home_order` is intentionally not exposed on NewsCreate/NewsUpdate — it is
only ever written by POST /news/reorder, which enforces the max-4/contiguous
invariant in one place.

Revision ID: 0014
Revises: 0013
Create Date: 2026-08-19

"""
from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE news ALTER COLUMN content DROP NOT NULL")
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS image_media_id UUID REFERENCES media(id)")
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS source_url TEXT")
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS source_name TEXT")
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS home_order INTEGER")


def downgrade() -> None:
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS home_order")
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS source_name")
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS source_url")
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS image_media_id")
