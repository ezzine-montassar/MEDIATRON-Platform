-- MEDIATRON platform — PostgreSQL schema (v1 draft)
--
-- Source of truth for these entities/fields: the lab's 11 official annual
-- activity-report Google Forms (2025, one 2024) + the PhD pre-registration
-- CSV + the full member roster PDF. See the project's memory files for the
-- form-by-form breakdown this was derived from.
--
-- Design notes:
--  - IDs are UUIDs (gen_random_uuid(), via pgcrypto) rather than serials —
--    safe to expose in a public API without leaking row counts.
--  - Open-ended classification fields (grade, project type/funding program,
--    convention nature, indexation...) are free TEXT, not SQL ENUMs: the
--    real-world data already has inconsistent values, and admins are
--    expected to regulate/normalize it through the app rather than through
--    a schema migration every time a new value shows up.
--  - Every admin-manageable resource (members, publications, projects,
--    events, news, positions, conventions, habilitations, theses) carries
--    the same approval-workflow columns, generalizing the confirmed /
--    pending_add / pending_delete state machine already validated in an
--    earlier iteration, plus a new pending_update state (that iteration
--    only had add/delete) since admins need to be able to
--    propose edits to existing confirmed rows, not just add/remove them.
--  - pgvector: `rag_chunks.embedding`, a general-purpose vector store for
--    the chatbot's semantic search — indexes members, publications,
--    projects, news, and events alike (see the table below), not just
--    publications. Dimension 768 matches the local multilingual
--    sentence-transformer used to compute it
--    (paraphrase-multilingual-mpnet-base-v2, see apps/api/app/embeddings.py)
--    — adjust if a different embedding model is chosen later. HNSW index,
--    not ivfflat — no retraining needed as the table grows.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================================
-- Shared "approval workflow" columns, repeated on every admin-manageable
-- table below (Postgres has no column mixins, so this is just documentation
-- of the convention — each CREATE TABLE spells the columns out):
--
--   status          TEXT NOT NULL DEFAULT 'confirmed'
--                     CHECK (status IN ('confirmed','pending_add','pending_update','pending_delete'))
--   pending_data    JSONB            -- staged column changes when status = 'pending_update'
--   initiated_by    UUID REFERENCES users(id)
--   initiated_role  TEXT CHECK (initiated_role IN ('admin','lab_head'))
--   reviewed_by     UUID REFERENCES users(id)
--   reviewed_at     TIMESTAMPTZ
--   created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
--   updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Research axes (from the public-site model) — referenced by members,
-- publications and projects for the consultant-facing site.
-- ----------------------------------------------------------------------------
CREATE TABLE research_axes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug        TEXT NOT NULL UNIQUE,
    title       TEXT NOT NULL,
    short_title TEXT,
    description TEXT,
    keywords    TEXT[] NOT NULL DEFAULT '{}',
    accent      TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Users (auth accounts). A user account only exists once someone on the
-- member roster has self-registered — see members.user_id below.
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email          TEXT NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,
    role           TEXT NOT NULL DEFAULT 'member'
                     CHECK (role IN ('member', 'admin', 'lab_head')),
    is_active      BOOLEAN NOT NULL DEFAULT true,
    -- Fallback display name for accounts with no matching `members` row
    -- (e.g. a lab_head-created admin who isn't a lab member) — members.*
    -- takes precedence whenever a link exists.
    first_name     TEXT,
    last_name      TEXT,
    last_login_at  TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Files stored in MinIO (S3-compatible). Every one of the source forms ends
-- in a mandatory PDF upload, so this table is referenced from several
-- content tables below rather than duplicating file columns everywhere.
-- ----------------------------------------------------------------------------
CREATE TABLE media (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bucket            TEXT NOT NULL,
    object_key        TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    mime_type         TEXT NOT NULL,
    size_bytes        BIGINT NOT NULL,
    page_count        INTEGER,        -- PDF page count; null for images
    uploaded_by       UUID REFERENCES users(id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (bucket, object_key)
);

-- ----------------------------------------------------------------------------
-- Members — the lab roster. This is the whitelist: only rows here (matched
-- by email) are allowed to self-register a user account. Populated from the
-- roster PDF (all grades) + the PhD CSV + the Human Resources form
-- (junior-recruit onboarding) + the Researcher Profile form (profile PDF).
-- ----------------------------------------------------------------------------
CREATE TABLE members (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id               UUID UNIQUE REFERENCES users(id),

    -- identity
    first_name            TEXT NOT NULL,
    last_name             TEXT NOT NULL,
    slug                  TEXT UNIQUE,
    email                 TEXT NOT NULL UNIQUE,
    national_id           TEXT,             -- CIN
    passport_number       TEXT,             -- for non-Tunisian members
    nationality            TEXT,
    birth_date            DATE,
    gender                TEXT CHECK (gender IN ('Female', 'Male')),
    phone                 TEXT,

    -- role at the lab
    grade                 TEXT,             -- e.g. "Professor", "Associate Professor",
                                              -- "Assistant Professor", "Technologist",
                                              -- "Assistant", "Postdoctoral Researcher",
                                              -- "Engineer", "PhD Student" — free text,
                                              -- admin-normalized, see schema notes.
    category               TEXT CHECK (category IN
                             ('faculty', 'postdoc', 'phd', 'engineer', 'staff', 'alumni')),
    institution            TEXT DEFAULT 'SUP''COM',  -- some members are hosted at
                                                        -- ISGB/UCAR, INSAT/UCAR, ESEN, etc.
    specialty              TEXT,
    diploma                TEXT,
    diploma_date           DATE,
    joined_year            INTEGER,
    is_active              BOOLEAN NOT NULL DEFAULT true,   -- false once they leave the lab

    -- public-site profile
    title                  TEXT,             -- display title, e.g. "PhD Candidate"
    bio                    TEXT,
    research_interests     TEXT[] NOT NULL DEFAULT '{}',
    photo_media_id         UUID REFERENCES media(id),
    researcher_sheet_media_id UUID REFERENCES media(id),   -- "Researcher Profile" PDF
    google_scholar_url     TEXT,
    linkedin_url           TEXT,
    orcid                  TEXT,
    social_links           JSONB NOT NULL DEFAULT '{}',  -- { "facebook": "https://...", ... } —
                                                            -- member-editable, instant-publish (no
                                                            -- approval workflow, unlike everything else here)
    scopus_author_id       TEXT,             -- Scopus Author ID, member-editable like orcid/
                                              -- google_scholar_url above
    scopus_document_count  INTEGER,          -- Scopus's own document count for this author,
                                              -- refreshed by re-running scripts/import_scopus_export.py

    -- PhD thesis info (category = 'phd' only) — shown on the public profile
    -- page in place of the generic title/bio block. Enrollment happens
    -- first; defense_date/co_director are filled in later, possibly years
    -- after.
    thesis_title                    TEXT,
    thesis_director_name            TEXT,
    thesis_co_director_name         TEXT,
    thesis_first_enrollment_year    INTEGER,
    thesis_is_cotutelle             BOOLEAN NOT NULL DEFAULT false,
    thesis_defense_date             DATE,

    -- approval workflow
    status                 TEXT NOT NULL DEFAULT 'confirmed'
                             CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
    pending_data           JSONB,
    initiated_by           UUID REFERENCES users(id),
    initiated_role         TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
    reviewed_by            UUID REFERENCES users(id),
    reviewed_at            TIMESTAMPTZ,

    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_members_email ON members (email);
CREATE INDEX idx_members_status ON members (status);

-- research axes a member is associated with (many-to-many)
CREATE TABLE member_axes (
    member_id  UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    axis_id    UUID NOT NULL REFERENCES research_axes(id) ON DELETE CASCADE,
    PRIMARY KEY (member_id, axis_id)
);

-- ----------------------------------------------------------------------------
-- Publications — shared base + one detail table per type (journal /
-- conference_chapter / book / patent). Patents are modeled as a publication
-- type rather than a separate top-level entity since "Patents" is one of
-- the lab's official publication-reporting categories.
-- ----------------------------------------------------------------------------
CREATE TABLE publications (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type              TEXT NOT NULL
                        CHECK (type IN ('journal', 'conference_chapter', 'book', 'patent')),
    slug              TEXT UNIQUE,
    title             TEXT NOT NULL,
    doi               TEXT,
    publication_date  DATE,
    axis_id           UUID REFERENCES research_axes(id),
    abstract          TEXT,                 -- not on the source forms, but needed for the
                                              -- public site / semantic search; admin-filled
    keywords          TEXT[] NOT NULL DEFAULT '{}',
    featured          BOOLEAN NOT NULL DEFAULT false,
    file_media_id     UUID REFERENCES media(id),
    cover_image_media_id UUID REFERENCES media(id),  -- representative image shown on the
                                                        -- public detail page (page-1 render or a
                                                        -- manual override) — see app/storage.py

    -- Scopus metadata (from scripts/import_scopus_export.py) — reported
    -- uniformly for journal and conference entries alike in the source data,
    -- so kept on the base row rather than duplicated across the per-type
    -- detail tables below.
    citation_count    INTEGER,
    scopus_eid        TEXT,
    scopus_url        TEXT,
    open_access_type  TEXT,             -- e.g. "All Open Access; Gold Open Access"
    oa_url            TEXT,             -- free full-text location (OA PDF or landing page)
                                         -- when file_media_id is null; see
                                         -- scripts/backfill_publication_pdfs.py
    issue             TEXT,
    article_number    TEXT,
    page_start        TEXT,
    page_end          TEXT,

    status            TEXT NOT NULL DEFAULT 'confirmed'
                        -- 'rejected' = a member's own pending_add submission that the lab head
                        -- turned down: kept (not deleted) so it stays visible in the member's own
                        -- dashboard with a "rejected" state, but never shown to public visitors.
                        CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete', 'rejected')),
    pending_data      JSONB,
    initiated_by      UUID REFERENCES users(id),
    initiated_role    TEXT CHECK (initiated_role IN ('admin', 'lab_head', 'member')),
    reviewed_by       UUID REFERENCES users(id),
    reviewed_at       TIMESTAMPTZ,

    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_publications_type ON publications (type);
CREATE INDEX idx_publications_status ON publications (status);
CREATE INDEX idx_publications_embedding ON publications USING ivfflat (embedding vector_cosine_ops);

-- volume/publisher_link/edition/publisher/isbn_issn are nullable rather than
-- NOT NULL: the official submission form marks them mandatory for a human
-- filling it in, but bulk-imported data (e.g. a Scopus export) legitimately
-- lacks them — don't block import on fields the source data doesn't have.
CREATE TABLE publication_journal_details (
    publication_id   UUID PRIMARY KEY REFERENCES publications(id) ON DELETE CASCADE,
    journal_name     TEXT NOT NULL,
    volume           TEXT,
    impact_factor    NUMERIC,
    quartile         TEXT CHECK (quartile IN ('Q1', 'Q2', 'Q3', 'Q4', 'Other')),
    indexation       TEXT,             -- free text for now, see open question on this field
    journal_website  TEXT,
    issn             TEXT
);

CREATE TABLE publication_conference_details (
    publication_id  UUID PRIMARY KEY REFERENCES publications(id) ON DELETE CASCADE,
    source_name     TEXT,             -- conference/proceedings/edited-book title
    editors         TEXT,
    publisher_link  TEXT,
    edition         TEXT,
    isbn_issn       TEXT
);

CREATE TABLE publication_book_details (
    publication_id  UUID PRIMARY KEY REFERENCES publications(id) ON DELETE CASCADE,
    year            INTEGER NOT NULL,
    publisher       TEXT,
    edition         TEXT,
    isbn_issn       TEXT
);

CREATE TABLE publication_patent_details (
    publication_id  UUID PRIMARY KEY REFERENCES publications(id) ON DELETE CASCADE,
    reference       TEXT NOT NULL,
    patent_type     TEXT NOT NULL CHECK (patent_type IN ('Innorpi', 'PCT'))
);

-- Up to 5 authors per publication in the source forms (journal / conference
-- / book), each either an internal lab member or an external co-author.
CREATE TABLE publication_authors (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publication_id   UUID NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
    author_position  SMALLINT NOT NULL,
    is_internal      BOOLEAN NOT NULL,
    member_id        UUID REFERENCES members(id),
    external_name    TEXT,
    external_email   TEXT,
    external_country TEXT,
    external_scopus_author_id TEXT,     -- Scopus Author ID for non-member co-authors
    UNIQUE (publication_id, author_position),
    CHECK (
        (is_internal AND member_id IS NOT NULL AND external_name IS NULL)
        OR
        (NOT is_internal AND member_id IS NULL AND external_name IS NOT NULL)
    )
);

-- ----------------------------------------------------------------------------
-- Projects ("Projets" form + the public-site project model).
-- ----------------------------------------------------------------------------
CREATE TABLE projects (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                TEXT UNIQUE,
    code                TEXT UNIQUE,          -- official project code from the reporting form
    category            TEXT CHECK (category IN ('national', 'bilateral', 'multilateral', 'international')),
    funding_program     TEXT,                 -- e.g. "PRIMA", "Eranet", "Other" — free text
    title               TEXT NOT NULL,
    summary             TEXT,
    description         TEXT,
    project_status      TEXT CHECK (project_status IN ('ongoing', 'completed', 'upcoming')),
    start_year          INTEGER,
    end_year            INTEGER,
    coordinator_member_id UUID REFERENCES members(id),
    coordinator_name    TEXT,                 -- fallback if coordinator isn't a members row
    budget_share        TEXT,
    funding             TEXT,
    partners            TEXT[] NOT NULL DEFAULT '{}',
    deliverables        TEXT[] NOT NULL DEFAULT '{}',
    axis_id             UUID REFERENCES research_axes(id),
    tags                TEXT[] NOT NULL DEFAULT '{}',
    image_media_id      UUID REFERENCES media(id),

    status              TEXT NOT NULL DEFAULT 'confirmed'
                          CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
    pending_data        JSONB,
    initiated_by        UUID REFERENCES users(id),
    initiated_role      TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
    reviewed_by         UUID REFERENCES users(id),
    reviewed_at         TIMESTAMPTZ,

    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Members participating in a project, beyond the single coordinator above
-- (many-to-many) — populated by scripts/import_scopus_export.py from the
-- Excel's projet_membre_postgres sheet.
CREATE TABLE project_members (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    member_id  UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, member_id)
);

-- ----------------------------------------------------------------------------
-- Events ("Scientific Events" form + the public-site event model).
-- ----------------------------------------------------------------------------
CREATE TABLE events (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              TEXT UNIQUE,
    title             TEXT NOT NULL,
    organizers        TEXT NOT NULL,
    event_date        DATE NOT NULL,
    end_date          DATE,
    location          TEXT NOT NULL,
    scope             TEXT CHECK (scope IN ('National', 'International')),
    event_type        TEXT CHECK (event_type IN
                         ('seminar', 'workshop', 'defense', 'conference', 'call-for-papers',
                          'forum', 'scientific-day', 'meeting', 'research-day', 'symposium', 'transfer-day')),
    description       TEXT,
    speaker           TEXT,
    registration_url  TEXT,

    status            TEXT NOT NULL DEFAULT 'confirmed'
                        CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
    pending_data      JSONB,
    initiated_by      UUID REFERENCES users(id),
    initiated_role    TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
    reviewed_by       UUID REFERENCES users(id),
    reviewed_at       TIMESTAMPTZ,

    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Members participating in an event, beyond the free-text `speaker` above
-- (many-to-many) — populated by scripts/import_scopus_export.py from the
-- Excel's manifestation_membre_postgres sheet.
CREATE TABLE event_members (
    event_id  UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    PRIMARY KEY (event_id, member_id)
);

-- ----------------------------------------------------------------------------
-- News & open positions — from the public-site model (Projet Montassar),
-- not covered by the official reporting forms but needed for the consultant
-- site and already had admin pages designed for them.
-- ----------------------------------------------------------------------------
CREATE TABLE news (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              TEXT UNIQUE,
    title             TEXT NOT NULL,
    news_date         DATE NOT NULL,
    excerpt           TEXT,
    content           TEXT NOT NULL,
    tags              TEXT[] NOT NULL DEFAULT '{}',

    status            TEXT NOT NULL DEFAULT 'confirmed'
                        CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
    pending_data      JSONB,
    initiated_by      UUID REFERENCES users(id),
    initiated_role    TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
    reviewed_by       UUID REFERENCES users(id),
    reviewed_at       TIMESTAMPTZ,

    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Extra downloadable files on a news item, beyond the single
-- document_media_id "flyer" slot above.
CREATE TABLE news_attachments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    news_id    UUID NOT NULL REFERENCES news(id) ON DELETE CASCADE,
    media_id   UUID NOT NULL REFERENCES media(id),
    label      TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Email OTP codes — every registration and every login requires a 6-digit
-- code emailed to the account's address, checked in a second step before a
-- session is issued. Keyed by email rather than user_id since registration
-- codes are issued before a `users` row exists.
-- ----------------------------------------------------------------------------
CREATE TABLE otp_codes (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email       TEXT NOT NULL,
    purpose     TEXT NOT NULL CHECK (purpose IN ('registration', 'login')),
    code_hash   TEXT NOT NULL,
    attempts    SMALLINT NOT NULL DEFAULT 0,
    expires_at  TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_otp_codes_email_purpose ON otp_codes (email, purpose);

-- ----------------------------------------------------------------------------
-- Self-registration verification links (spec §2.4: emailed link, valid 24h).
-- Distinct from otp_codes above: this is an opaque token embedded in a
-- clickable URL, not a short code re-entered by hand. Login's OTP step is
-- unaffected.
-- ----------------------------------------------------------------------------
CREATE TABLE email_verification_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id   UUID NOT NULL REFERENCES members(id),
    token_hash  TEXT NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE positions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title              TEXT NOT NULL,
    position_type      TEXT NOT NULL CHECK (position_type IN ('phd', 'postdoc', 'internship', 'job')),
    deadline           DATE,
    description        TEXT NOT NULL,
    open_status        TEXT NOT NULL DEFAULT 'open' CHECK (open_status IN ('open', 'closed')),
    -- Lab-head-defined application form (Google-Forms-style), see
    -- position_applications below. [{id, label, type, required, options, fixed}, ...]
    application_form   JSONB NOT NULL DEFAULT '[
        {"id":"applicant_name","label":"Full name","type":"text","required":true,"options":[],"fixed":true},
        {"id":"applicant_email","label":"Email","type":"email","required":true,"options":[],"fixed":true}
    ]',

    status         TEXT NOT NULL DEFAULT 'confirmed'
                     CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
    pending_data   JSONB,
    initiated_by   UUID REFERENCES users(id),
    initiated_role TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
    reviewed_by    UUID REFERENCES users(id),
    reviewed_at    TIMESTAMPTZ,

    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per candidate submission against a position's application_form —
-- not part of the confirmed/pending approval workflow above (private inbound
-- submissions, not published content).
CREATE TABLE position_applications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    position_id UUID NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
    answers     JSONB NOT NULL DEFAULT '{}',
    reviewed    BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Institutions MEDIATRON partners with, managed directly by the Lab Head and
-- shown on the public About page — distinct from projects.partners
-- (free-text names mentioned per-project), this is a dedicated, curated
-- directory with its own logo/description/social links.
CREATE TABLE partner_institutions (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                     TEXT NOT NULL,
    logo_media_id            UUID REFERENCES media(id),
    website_url              TEXT,
    partner_description      TEXT,
    partnership_description  TEXT,
    social_links             JSONB NOT NULL DEFAULT '{}',

    status         TEXT NOT NULL DEFAULT 'confirmed'
                     CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
    pending_data   JSONB,
    initiated_by   UUID REFERENCES users(id),
    initiated_role TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
    reviewed_by    UUID REFERENCES users(id),
    reviewed_at    TIMESTAMPTZ,

    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- RAG chunks — vector store for the chatbot's semantic search
-- (apps/api/app/rag.py). One row per indexed piece of content across several
-- source tables (members, publications, projects, news, events); chunk_index
-- is reserved for a future multi-chunk pass over long content but the
-- current indexer always writes a single chunk_index=0 row per source row.
-- Rebuilt via scripts/build_rag_index.py or POST /rag/reindex, not kept live
-- in sync with writes to the source tables (see rag.py's module docstring).
-- ----------------------------------------------------------------------------
CREATE TABLE rag_chunks (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_type  TEXT NOT NULL CHECK (source_type IN
                    ('member', 'publication', 'project', 'news', 'event')),
    source_id    UUID NOT NULL,
    chunk_index  SMALLINT NOT NULL DEFAULT 0,
    content      TEXT NOT NULL,             -- exact text that was embedded
    metadata     JSONB NOT NULL DEFAULT '{}', -- {title, url, ...} for citations, no join needed
    embedding    vector(768) NOT NULL,

    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (source_type, source_id, chunk_index)
);

CREATE INDEX idx_rag_chunks_embedding ON rag_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX idx_rag_chunks_source ON rag_chunks (source_type, source_id);

-- ----------------------------------------------------------------------------
-- Chat query log — one row per visitor question to the assistant widget
-- (apps/web/app/api/assistant/route.ts -> POST /rag/query-log). Purpose: tune
-- rag_similarity_threshold and later retrieval changes against real traffic,
-- and surface the questions that fell back to a canned reply. Written
-- best-effort (a logging failure never breaks the reply). Anonymous: no IP /
-- user id; session_id is an ephemeral per-widget-mount UUID from the browser,
-- only for grouping one conversation. A nightly job (app/main.py) and
-- scripts/prune_chat_log.py drop rows older than chat_query_retention_days.
-- ----------------------------------------------------------------------------
CREATE TABLE chat_queries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    session_id      UUID,
    question        TEXT NOT NULL,
    lang            TEXT,                       -- 'en' | 'fr' | 'other' (heuristic)
    route_taken     TEXT NOT NULL CHECK (route_taken IN
                      ('rag', 'author_publications', 'topic_publications',
                       'static_fallback', 'empty_query')),
    answered_by     TEXT NOT NULL CHECK (answered_by IN ('llm', 'structured', 'static')),
    fallback_reason TEXT CHECK (fallback_reason IN
                      ('low_similarity', 'no_results', 'ollama_error', 'search_error')),
    top_similarity  DOUBLE PRECISION,           -- best cosine among retrieved chunks
    results_count   SMALLINT NOT NULL DEFAULT 0,
    retrieved       JSONB NOT NULL DEFAULT '[]', -- [{source_type,title,url,similarity}] top-k
    result_links    JSONB NOT NULL DEFAULT '[]', -- {label,href}[] actually shown to the visitor
    answer_chars    INTEGER NOT NULL DEFAULT 0,
    total_ms        INTEGER,
    retrieval_ms    INTEGER,
    generation_ms   INTEGER,
    error           TEXT
);

CREATE INDEX idx_chat_queries_created_at ON chat_queries (created_at DESC);
CREATE INDEX idx_chat_queries_route ON chat_queries (route_taken);
CREATE INDEX idx_chat_queries_session ON chat_queries (session_id);

-- ----------------------------------------------------------------------------
-- Newsletter subscribers — public visitors who asked to receive the weekly
-- digest (new publications / news / projects). Single opt-in: the row is
-- created straight away and a welcome email is sent. `unsubscribe_token` is
-- the opaque token embedded in every email's one-click unsubscribe link;
-- unsubscribing DELETES the row. `last_sent_at` is the per-subscriber digest
-- watermark (set to now() at signup so the first digest only covers content
-- published after they joined). Not part of the approval workflow.
-- ----------------------------------------------------------------------------
CREATE TABLE newsletter_subscribers (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email             TEXT NOT NULL UNIQUE,
    unsubscribe_token TEXT NOT NULL UNIQUE,
    last_sent_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Contact messages — every submission of the public Contact form, persisted
-- so nothing is lost even if the lab-inbox notification email fails. `handled`
-- mirrors position_applications.reviewed for a future Lab Head triage view.
-- Private inbound submissions, not part of the approval workflow.
-- ----------------------------------------------------------------------------
CREATE TABLE contact_messages (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    subject     TEXT,
    message     TEXT NOT NULL,
    handled     BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_contact_messages_created_at ON contact_messages (created_at DESC);
