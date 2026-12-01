"""Scope cleanup (drop Conventions/Habilitations/Theses/PhdProfile) + registration links

Audit against the internship supervisor's written specification found that
Conventions, Habilitations and standalone Theses are admin sections with no
counterpart anywhere in the spec's site structure or role charter — they were
carried over from an earlier internal reporting-forms project, not the public
COSIM site. Removed outright rather than left dormant.

The spec models a PhD student's thesis info (title, director, co-director,
enrollment year) as part of their own member profile, not a separately
managed record — so those fields move from the (dropped) `theses` table, and
from the already-router-less `phd_profiles` table it duplicated, onto
`members` directly. Existing `phd_profiles` rows are backfilled first.

Also adds `email_verification_tokens`, backing the spec's registration flow
(§2.4): an emailed link valid 24h, replacing the OTP-code registration step
(login's OTP step is untouched).

Revision ID: 0018
Revises: 0017
Create Date: 2026-08-24

"""
from alembic import op

revision = "0018"
down_revision = "0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS thesis_title TEXT")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS thesis_director_name TEXT")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS thesis_co_director_name TEXT")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS thesis_first_enrollment_year INTEGER")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS thesis_is_cotutelle BOOLEAN NOT NULL DEFAULT false")
    op.execute("ALTER TABLE members ADD COLUMN IF NOT EXISTS thesis_defense_date DATE")

    # Backfill from phd_profiles (enrollment-time info) before dropping it —
    # thesis_subject -> thesis_title is the closest available mapping (the
    # dedicated `theses` table, dropped below, held the final defense title,
    # which by definition doesn't exist yet for members who never had a row
    # there).
    op.execute(
        """
        UPDATE members m
        SET thesis_title = p.thesis_subject,
            thesis_director_name = p.director_name,
            thesis_is_cotutelle = p.is_cotutelle,
            thesis_first_enrollment_year = EXTRACT(YEAR FROM p.first_enrollment_date)::INTEGER
        FROM phd_profiles p
        WHERE p.member_id = m.id
        """
    )

    # Completed theses (title/director/co-director/defense_date) take
    # precedence over the phd_profiles backfill above where both exist, since
    # they represent the final, defended state.
    op.execute(
        """
        UPDATE members m
        SET thesis_title = t.title,
            thesis_director_name = t.director_name,
            thesis_co_director_name = t.co_director_name,
            thesis_first_enrollment_year = t.first_enrollment_year,
            thesis_is_cotutelle = t.is_cotutelle,
            thesis_defense_date = t.defense_date
        FROM theses t
        WHERE t.member_id = m.id
        """
    )

    op.execute("DROP TABLE IF EXISTS phd_profiles")
    op.execute("DROP TABLE IF EXISTS theses")
    op.execute("DROP TABLE IF EXISTS habilitations")
    op.execute("DROP TABLE IF EXISTS conventions")

    op.execute(
        """
        CREATE TABLE email_verification_tokens (
            id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            member_id   UUID NOT NULL REFERENCES members(id),
            token_hash  TEXT NOT NULL UNIQUE,
            expires_at  TIMESTAMPTZ NOT NULL,
            consumed_at TIMESTAMPTZ,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS email_verification_tokens")

    op.execute(
        """
        CREATE TABLE conventions (
            id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            scope             TEXT NOT NULL CHECK (scope IN ('National', 'International')),
            partner_name      TEXT NOT NULL,
            nature            TEXT,
            summary           TEXT NOT NULL,
            financial_impact  TEXT NOT NULL,
            in_kind_impact    TEXT,
            signed_date       DATE NOT NULL,
            file_media_id     UUID REFERENCES media(id),
            status            TEXT NOT NULL DEFAULT 'confirmed'
                                CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
            pending_data      JSONB,
            initiated_by      UUID REFERENCES users(id),
            initiated_role    TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
            reviewed_by       UUID REFERENCES users(id),
            reviewed_at       TIMESTAMPTZ,
            created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        """
        CREATE TABLE habilitations (
            id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            title             TEXT NOT NULL,
            holder_member_id  UUID NOT NULL REFERENCES members(id),
            supervisor_name   TEXT NOT NULL,
            defense_date      DATE NOT NULL,
            file_media_id     UUID REFERENCES media(id),
            status            TEXT NOT NULL DEFAULT 'confirmed'
                                CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
            pending_data      JSONB,
            initiated_by      UUID REFERENCES users(id),
            initiated_role    TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
            reviewed_by       UUID REFERENCES users(id),
            reviewed_at       TIMESTAMPTZ,
            created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        """
        CREATE TABLE theses (
            id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            member_id              UUID NOT NULL REFERENCES members(id),
            title                  TEXT NOT NULL,
            summary                TEXT NOT NULL,
            first_enrollment_year  INTEGER NOT NULL,
            director_name          TEXT NOT NULL,
            is_cotutelle           BOOLEAN NOT NULL DEFAULT false,
            co_director_name       TEXT,
            defense_date           DATE,
            cover_page_media_id    UUID REFERENCES media(id),
            status                 TEXT NOT NULL DEFAULT 'confirmed'
                                     CHECK (status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')),
            pending_data           JSONB,
            initiated_by           UUID REFERENCES users(id),
            initiated_role         TEXT CHECK (initiated_role IN ('admin', 'lab_head')),
            reviewed_by            UUID REFERENCES users(id),
            reviewed_at            TIMESTAMPTZ,
            created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        """
        CREATE TABLE phd_profiles (
            member_id             UUID PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,
            thesis_subject        TEXT NOT NULL,
            director_member_id    UUID REFERENCES members(id),
            director_name         TEXT,
            is_cotutelle          BOOLEAN NOT NULL DEFAULT false,
            cotutelle_partner     TEXT,
            first_enrollment_date DATE,
            notes                 TEXT
        )
        """
    )

    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS thesis_title")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS thesis_director_name")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS thesis_co_director_name")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS thesis_first_enrollment_year")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS thesis_is_cotutelle")
    op.execute("ALTER TABLE members DROP COLUMN IF EXISTS thesis_defense_date")
