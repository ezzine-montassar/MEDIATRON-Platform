"""Publication file attachments (PDF + cover image), backed by MinIO

Implements the generic `media` table that infra/db/schema.sql already drafted
(bucket/object_key/original_filename/mime_type/size_bytes/uploaded_by) but
that was never carried into models.py or a migration — see app/storage.py for
the MinIO client and app/document_processing.py for the PDF/DOCX handling
that populates it. Scoped to publications only for now: adds
`publications.file_media_id` (also already drafted in schema.sql) plus a new
`cover_image_media_id` (not in the original draft — a representative image
extracted from/attached to the document, following the same
`image_media_id`/`cover_page_media_id` naming already used on
projects/theses).

`media.page_count` goes one column beyond the schema.sql draft: a PDF-specific
fact (null for images) that belongs on the file-metadata table rather than on
`publications`, so it stays reusable if other entities (theses,
habilitations) attach PDFs later.

All statements are guarded (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS): this
dev DB turns out to have been bootstrapped straight from
infra/db/schema.sql's "v1 draft" (which already had `media` and
`publications.file_media_id`, just never an alembic migration for them) with
the alembic version table then stamped forward — so `media` and
`file_media_id` may already exist here even though no earlier migration
created them. The guards make this migration correct both on that DB and on
one built purely by running 0001..0011 from empty, where none of this exists
yet.

Revision ID: 0012
Revises: 0011
Create Date: 2026-08-17

"""
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS media (
            id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            bucket            TEXT NOT NULL,
            object_key        TEXT NOT NULL,
            original_filename TEXT NOT NULL,
            mime_type         TEXT NOT NULL,
            size_bytes        BIGINT NOT NULL,
            uploaded_by       UUID REFERENCES users(id),
            created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
            UNIQUE (bucket, object_key)
        )
        """
    )
    op.execute("ALTER TABLE media ADD COLUMN IF NOT EXISTS page_count INTEGER")
    op.execute("ALTER TABLE publications ADD COLUMN IF NOT EXISTS file_media_id UUID REFERENCES media(id)")
    op.execute("ALTER TABLE publications ADD COLUMN IF NOT EXISTS cover_image_media_id UUID REFERENCES media(id)")


def downgrade() -> None:
    op.execute("ALTER TABLE publications DROP COLUMN IF EXISTS cover_image_media_id")
    op.execute("ALTER TABLE publications DROP COLUMN IF EXISTS file_media_id")
    op.execute("DROP TABLE IF EXISTS media")
