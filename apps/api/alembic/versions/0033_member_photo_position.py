"""Member photo reposition (Facebook-style, non-destructive)

Adds `members.photo_position_x`, `members.photo_position_y` and
`members.photo_zoom` — how the member's uploaded photo is framed inside the
(always square) avatar. The stored image is never re-cropped; these three
numbers drive `object-position` (x/y, as a percentage focal point) and a
`transform: scale()` about that point (zoom, 1-3) on every display site.

Defaults 50 / 50 / 1 reproduce a plain `object-fit: cover`, so every photo
uploaded before this migration keeps its current framing untouched.

Revision ID: 0033
Revises: 0032
Create Date: 2026-09-07

"""
from alembic import op

revision = "0033"
down_revision = "0032"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS photo_position_x DOUBLE PRECISION NOT NULL DEFAULT 50")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS photo_position_y DOUBLE PRECISION NOT NULL DEFAULT 50")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS photo_zoom DOUBLE PRECISION NOT NULL DEFAULT 1")


def downgrade() -> None:
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS photo_position_x")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS photo_position_y")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS photo_zoom")
