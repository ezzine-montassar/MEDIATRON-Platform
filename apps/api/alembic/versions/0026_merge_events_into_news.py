"""Merge Events into News; add News.category + News.end_date

Spec's "News and Events" section (3.6) describes ONE directory with ONE
fixed category taxonomy (Table 15: PhD Defense, Award, Open Position,
Seminar, Conference, Partnership, General) — not two separate resources.
The app had instead grown a standalone `events` table with its own,
unrelated `event_type` taxonomy (seminar/workshop/defense/conference/...).
This migration folds `events` into `news`:

  - Adds News.category (the spec's 7-value taxonomy) and News.end_date
    (spec Table 17 calls the detail page's date field "Important Dates",
    plural — a single news_date can't express a multi-day conference).
  - Copies every event row into news, mapping event_type -> category and
    folding location/organizers/speaker/registration_url (which News has
    no dedicated columns for) into the markdown `content` body so nothing
    is silently lost.
  - Renames event_members -> news_members so existing member associations
    (populated by scripts/import_scopus_export.py) carry over untouched —
    the row ids are reused as-is, so the FK rename alone keeps them valid.
  - Drops the now-empty `events` table and removes 'event' from
    rag_chunks.source_type.
  - Drops News.home_order and the homepage-curation feature it backed
    (POST /news/reorder) — spec Figure 4 calls the homepage block an
    "automatic preview" of the 3 most recent items, not admin-curated.

Revision ID: 0026
Revises: 0025
Create Date: 2026-08-26

"""
from alembic import op

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS category TEXT")
    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS end_date DATE")
    op.execute("UPDATE news SET category = 'general' WHERE category IS NULL")
    op.execute("ALTER TABLE news ALTER COLUMN category SET NOT NULL")
    op.execute("ALTER TABLE news ALTER COLUMN category SET DEFAULT 'general'")
    op.execute(
        """
        ALTER TABLE news ADD CONSTRAINT news_category_check
        CHECK (category IN ('phd_defense','award','open_position','seminar','conference','partnership','general'))
        """
    )

    # event_type -> News.category. Only 'defense'/'seminar'/'conference' have
    # a direct match; everything else (workshop/call-for-papers/forum/
    # scientific-day/meeting/research-day/symposium/transfer-day) becomes
    # 'general' rather than guessing a closer fit.
    op.execute(
        """
        INSERT INTO news (
            id, slug, title, category, news_date, end_date, excerpt, content, tags,
            status, pending_data, initiated_by, initiated_role, reviewed_by, reviewed_at,
            created_at, updated_at
        )
        SELECT
            e.id,
            CASE
                WHEN e.slug IS NOT NULL AND NOT EXISTS (SELECT 1 FROM news n WHERE n.slug = e.slug)
                THEN e.slug ELSE NULL
            END,
            e.title,
            CASE e.event_type
                WHEN 'defense' THEN 'phd_defense'
                WHEN 'seminar' THEN 'seminar'
                WHEN 'conference' THEN 'conference'
                ELSE 'general'
            END,
            e.event_date,
            e.end_date,
            NULL,
            trim(BOTH '. ' FROM
                coalesce(e.description || '. ', '') ||
                coalesce('Organizers: ' || NULLIF(e.organizers, '') || '. ', '') ||
                coalesce('Location: ' || NULLIF(e.location, '') || '. ', '') ||
                coalesce('Speaker: ' || NULLIF(e.speaker, '') || '. ', '') ||
                coalesce('Register: ' || NULLIF(e.registration_url, ''), '')
            ),
            '{}',
            -- Pending events reference event-only fields (event_type, location,
            -- ...) in pending_data that no longer exist on News, so every
            -- migrated row lands 'confirmed' with pending_data cleared rather
            -- than carrying over a now-invalid pending edit.
            'confirmed',
            NULL,
            e.initiated_by, e.initiated_role, e.reviewed_by, e.reviewed_at,
            e.created_at, e.updated_at
        FROM events e
        """
    )

    op.execute("ALTER TABLE event_members RENAME COLUMN event_id TO news_id")
    op.execute("ALTER TABLE event_members RENAME TO news_members")
    op.execute(
        """
        ALTER TABLE news_members
        DROP CONSTRAINT IF EXISTS event_members_event_id_fkey,
        ADD CONSTRAINT news_members_news_id_fkey FOREIGN KEY (news_id) REFERENCES news(id) ON DELETE CASCADE
        """
    )

    op.execute("DROP TABLE events")

    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS home_order")

    op.execute("DELETE FROM rag_chunks WHERE source_type = 'event'")
    op.execute("ALTER TABLE rag_chunks DROP CONSTRAINT IF EXISTS rag_chunks_source_type_check")
    op.execute(
        """
        ALTER TABLE rag_chunks ADD CONSTRAINT rag_chunks_source_type_check
        CHECK (source_type IN ('member','publication','project','news'))
        """
    )


def downgrade() -> None:
    op.execute(
        """
        CREATE TABLE events (
            id                UUID PRIMARY KEY,
            slug              TEXT UNIQUE,
            title             TEXT NOT NULL,
            organizers        TEXT NOT NULL DEFAULT 'MEDIATRON',
            event_date        DATE NOT NULL,
            end_date          DATE,
            location          TEXT NOT NULL DEFAULT '—',
            scope             TEXT CHECK (scope IN ('National','International')),
            event_type        TEXT CHECK (event_type IN ('seminar','workshop','defense','conference','call-for-papers',
                                'forum','scientific-day','meeting','research-day','symposium','transfer-day')),
            description       TEXT,
            speaker           TEXT,
            registration_url  TEXT,
            status            TEXT NOT NULL DEFAULT 'confirmed'
                                CHECK (status IN ('confirmed','pending_add','pending_update','pending_delete')),
            pending_data      JSONB,
            initiated_by      UUID REFERENCES users(id),
            initiated_role    TEXT CHECK (initiated_role IN ('admin','lab_head')),
            reviewed_by       UUID REFERENCES users(id),
            reviewed_at       TIMESTAMPTZ,
            created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    # Data merged into `news` by upgrade() is not split back out — this
    # restores structure only, matching this migration's other hard-to-fully-
    # reverse steps (content merges, source_type deletes).
    op.execute("ALTER TABLE news_members RENAME TO event_members")
    op.execute("ALTER TABLE event_members RENAME COLUMN news_id TO event_id")
    op.execute(
        """
        ALTER TABLE event_members
        DROP CONSTRAINT IF EXISTS news_members_news_id_fkey,
        ADD CONSTRAINT event_members_event_id_fkey FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
        """
    )

    op.execute("ALTER TABLE news ADD COLUMN IF NOT EXISTS home_order INTEGER")
    op.execute("ALTER TABLE news DROP CONSTRAINT IF EXISTS news_category_check")
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS category")
    op.execute("ALTER TABLE news DROP COLUMN IF EXISTS end_date")

    op.execute("ALTER TABLE rag_chunks DROP CONSTRAINT IF EXISTS rag_chunks_source_type_check")
    op.execute(
        """
        ALTER TABLE rag_chunks ADD CONSTRAINT rag_chunks_source_type_check
        CHECK (source_type IN ('member','publication','project','news','event'))
        """
    )
