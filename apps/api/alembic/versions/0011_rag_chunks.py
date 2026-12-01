"""Vector RAG chunk store for the chatbot's semantic search

Replaces the single unused `publications.embedding` column (added in the
initial schema, documented as "for future RAG chat", never wired up by any
code — confirmed by a repo-wide grep) with a general-purpose `rag_chunks`
table that indexes members, publications, projects, news, and events alike,
not just publications. `chunk_index` is kept even though the current
indexing pass always writes chunk_index=0 (one embedding per record) — it
lets a future pass split long content into multiple chunks without another
migration.

Uses an HNSW index rather than the older ivfflat: the running Postgres has
pgvector 0.8.5 (confirmed via `SELECT extversion FROM pg_extension`), which
supports HNSW fully, and HNSW needs no retraining as the table grows.

Written as raw DDL rather than SQLAlchemy Core column types, matching how
the base schema.sql defines the sibling `publications.embedding` column —
app/models.py's `RagChunk.embedding` is typed via `pgvector.sqlalchemy.Vector`
for ORM use (already an existing dependency), but that's a models.py
concern, not this migration's.

Revision ID: 0011
Revises: 0010
Create Date: 2026-08-16

"""
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DROP INDEX IF EXISTS idx_publications_embedding")
    op.execute("ALTER TABLE publications DROP COLUMN IF EXISTS embedding")

    op.execute(
        """
        CREATE TABLE rag_chunks (
            id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            source_type  TEXT NOT NULL CHECK (source_type IN
                            ('member','publication','project','news','event')),
            source_id    UUID NOT NULL,
            chunk_index  SMALLINT NOT NULL DEFAULT 0,
            content      TEXT NOT NULL,
            metadata     JSONB NOT NULL DEFAULT '{}',
            embedding    vector(768) NOT NULL,
            created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
            UNIQUE (source_type, source_id, chunk_index)
        )
        """
    )
    op.execute(
        "CREATE INDEX idx_rag_chunks_embedding ON rag_chunks "
        "USING hnsw (embedding vector_cosine_ops)"
    )
    op.execute("CREATE INDEX idx_rag_chunks_source ON rag_chunks (source_type, source_id)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS rag_chunks")
    op.execute("ALTER TABLE publications ADD COLUMN embedding vector(768)")
    op.execute(
        "CREATE INDEX idx_publications_embedding ON publications "
        "USING ivfflat (embedding vector_cosine_ops)"
    )
