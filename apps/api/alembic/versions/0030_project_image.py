"""Project cover image

Adds `projects.image_media_id` — an optional cover image (shared `media`
table, same shape as `news.image_media_id`). Surfaced on the public
`/projects` listing's redesigned cards (image-on-top banner) and uploadable
from the Lab Head project form, either as a file or fetched from a web URL.

Revision ID: 0030
Revises: 0029
Create Date: 2026-08-31

"""
from alembic import op

revision = "0030"
down_revision = "0029"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE projects ADD COLUMN IF NOT EXISTS image_media_id UUID REFERENCES media(id)")


def downgrade() -> None:
    op.execute("ALTER TABLE projects DROP COLUMN IF EXISTS image_media_id")
