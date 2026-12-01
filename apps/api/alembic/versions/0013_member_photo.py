"""Member profile photos, backed by the same `media` table publications use

Adds `members.photo_media_id` — already drafted in infra/db/schema.sql (see
migration 0012's note on that file being the original, never-fully-migrated
schema draft) but, like `publications.file_media_id` before it, never made it
into an alembic migration. Guarded with IF NOT EXISTS for the same reason as
0012: this dev DB was bootstrapped from schema.sql directly, so the column
may already exist even though no prior migration created it.

Revision ID: 0013
Revises: 0012
Create Date: 2026-08-17

"""
from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS photo_media_id UUID REFERENCES media(id)")


def downgrade() -> None:
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS photo_media_id")
