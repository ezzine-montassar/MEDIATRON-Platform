"""Chat query log — one row per visitor question to the assistant widget

Captures the structured trace of every /api/assistant call (which branch
answered, retrieval scores, latencies) so rag_similarity_threshold — and
every later retrieval change — can be judged against real traffic instead of
guesswork, and so the questions that fell back to a canned reply are
captured as a list to mine for what to improve next. Also feeds a future Lab
Head "chatbot insights" panel.

Written best-effort by the Next.js orchestrator via POST /rag/query-log (a
logging failure never breaks the visitor's reply). A nightly APScheduler job
in app/main.py, and scripts/prune_chat_log.py, drop rows older than
settings.chat_query_retention_days.

Anonymous by design: no IP, no user agent, no user id. `session_id` is an
ephemeral per-widget-mount UUID generated in the browser, only good for
grouping the turns of one conversation.

Revision ID: 0028
Revises: 0027
Create Date: 2026-08-28

"""
from alembic import op

revision = "0028"
down_revision = "0027"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE chat_queries (
            id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
            session_id      UUID,
            question        TEXT NOT NULL,
            lang            TEXT,
            route_taken     TEXT NOT NULL CHECK (route_taken IN
                              ('rag', 'author_publications', 'topic_publications',
                               'static_fallback', 'empty_query')),
            answered_by     TEXT NOT NULL CHECK (answered_by IN ('llm', 'structured', 'static')),
            fallback_reason TEXT CHECK (fallback_reason IN
                              ('low_similarity', 'no_results', 'ollama_error', 'search_error')),
            top_similarity  DOUBLE PRECISION,
            results_count   SMALLINT NOT NULL DEFAULT 0,
            retrieved       JSONB NOT NULL DEFAULT '[]',
            result_links    JSONB NOT NULL DEFAULT '[]',
            answer_chars    INTEGER NOT NULL DEFAULT 0,
            total_ms        INTEGER,
            retrieval_ms    INTEGER,
            generation_ms   INTEGER,
            error           TEXT
        )
        """
    )
    op.execute("CREATE INDEX idx_chat_queries_created_at ON chat_queries (created_at DESC)")
    op.execute("CREATE INDEX idx_chat_queries_route ON chat_queries (route_taken)")
    op.execute("CREATE INDEX idx_chat_queries_session ON chat_queries (session_id)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS chat_queries")
