"""Position application form (Lab Head builds a Google-Forms-style form per position)

The Lab Head asked for a way to let students apply to a position (internship,
PhD, ...) directly on the site — a custom form per position, plus a place to
review submissions. `positions.application_form` holds the field
definitions; `position_applications` holds one row per submission.

Revision ID: 0021
Revises: 0020
Create Date: 2026-08-25

"""
import sqlalchemy as sa
from alembic import op

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None

_DEFAULT_FORM_JSON = (
    '[{"id":"applicant_name","label":"Full name","type":"text","required":true,"options":[],"fixed":true},'
    '{"id":"applicant_email","label":"Email","type":"email","required":true,"options":[],"fixed":true}]'
)


def upgrade() -> None:
    op.execute("ALTER TABLE positions ADD COLUMN IF NOT EXISTS application_form JSONB NOT NULL DEFAULT '[]'::jsonb")
    
    # Utilisation de sa.text() et bindparams pour éviter que SQLAlchemy ne confonde les ':' du JSON avec des variables
    stmt = sa.text("UPDATE positions SET application_form = CAST(:form AS jsonb) WHERE application_form = '[]'::jsonb")
    op.execute(stmt.bindparams(form=_DEFAULT_FORM_JSON))

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS position_applications (
            id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            position_id UUID NOT NULL REFERENCES positions(id) ON DELETE CASCADE,
            answers     JSONB NOT NULL DEFAULT '{}',
            reviewed    BOOLEAN NOT NULL DEFAULT false,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS position_applications")
    op.execute("ALTER TABLE positions DROP COLUMN IF EXISTS application_form")