"""Rename Positions -> Opportunities (tables, columns, constraints) + news category

Vocabulary change requested by the lab: the "Positions" section becomes
"Opportunities" everywhere, including the database.

  - `positions`              -> `opportunities`
  - `positions.position_type` -> `opportunities.opportunity_type`
  - `position_applications`   -> `opportunity_applications`
  - `position_applications.position_id` -> `opportunity_applications.opportunity_id`
  - the `news.category` value `open_position` -> `open_opportunity` (a *news*
    taxonomy entry meaning "job-opening announcement" — renamed for consistency)

PostgreSQL rewrites column references inside dependent CHECK constraints and
foreign keys automatically on RENAME, so only the constraint *names* are
touched here (cosmetic, to keep the DB in step with the ORM model's
`name=` strings). Non-domain uses of the word "position" (e.g.
`publication_authors.author_position`) are deliberately left alone.

Revision ID: 0032
Revises: 0031
Create Date: 2026-09-03

"""
from alembic import op

revision = "0032"
down_revision = "0031"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # --- tables + columns ------------------------------------------------
    op.execute("ALTER TABLE positions RENAME TO opportunities")
    op.execute("ALTER TABLE opportunities RENAME COLUMN position_type TO opportunity_type")
    op.execute("ALTER TABLE position_applications RENAME TO opportunity_applications")
    op.execute("ALTER TABLE opportunity_applications RENAME COLUMN position_id TO opportunity_id")

    # --- constraint / index names (cosmetic) ---------------------------
    op.execute("ALTER TABLE opportunities RENAME CONSTRAINT positions_pkey TO opportunities_pkey")
    op.execute(
        "ALTER TABLE opportunities RENAME CONSTRAINT positions_position_type_check "
        "TO opportunities_opportunity_type_check"
    )
    op.execute(
        "ALTER TABLE opportunities RENAME CONSTRAINT positions_open_status_check "
        "TO opportunities_open_status_check"
    )
    op.execute("ALTER TABLE opportunities RENAME CONSTRAINT positions_status_check TO opportunities_status_check")
    op.execute(
        "ALTER TABLE opportunities RENAME CONSTRAINT positions_initiated_role_check "
        "TO opportunities_initiated_role_check"
    )
    op.execute("ALTER TABLE opportunity_applications RENAME CONSTRAINT position_applications_pkey TO opportunity_applications_pkey")
    op.execute(
        "ALTER TABLE opportunity_applications RENAME CONSTRAINT position_applications_position_id_fkey "
        "TO opportunity_applications_opportunity_id_fkey"
    )

    # --- news.category value rename -----------------------------------
    op.execute("ALTER TABLE news DROP CONSTRAINT IF EXISTS news_category_check")
    op.execute("UPDATE news SET category = 'open_opportunity' WHERE category = 'open_position'")
    op.execute(
        """
        ALTER TABLE news ADD CONSTRAINT news_category_check
        CHECK (category IN ('phd_defense','award','open_opportunity','seminar','conference','partnership','general'))
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE news DROP CONSTRAINT IF EXISTS news_category_check")
    op.execute("UPDATE news SET category = 'open_position' WHERE category = 'open_opportunity'")
    op.execute(
        """
        ALTER TABLE news ADD CONSTRAINT news_category_check
        CHECK (category IN ('phd_defense','award','open_position','seminar','conference','partnership','general'))
        """
    )

    op.execute(
        "ALTER TABLE opportunity_applications RENAME CONSTRAINT opportunity_applications_opportunity_id_fkey "
        "TO position_applications_position_id_fkey"
    )
    op.execute("ALTER TABLE opportunity_applications RENAME CONSTRAINT opportunity_applications_pkey TO position_applications_pkey")
    op.execute(
        "ALTER TABLE opportunities RENAME CONSTRAINT opportunities_initiated_role_check "
        "TO positions_initiated_role_check"
    )
    op.execute("ALTER TABLE opportunities RENAME CONSTRAINT opportunities_status_check TO positions_status_check")
    op.execute(
        "ALTER TABLE opportunities RENAME CONSTRAINT opportunities_open_status_check "
        "TO positions_open_status_check"
    )
    op.execute(
        "ALTER TABLE opportunities RENAME CONSTRAINT opportunities_opportunity_type_check "
        "TO positions_position_type_check"
    )
    op.execute("ALTER TABLE opportunities RENAME CONSTRAINT opportunities_pkey TO positions_pkey")

    op.execute("ALTER TABLE opportunity_applications RENAME COLUMN opportunity_id TO position_id")
    op.execute("ALTER TABLE opportunity_applications RENAME TO position_applications")
    op.execute("ALTER TABLE opportunities RENAME COLUMN opportunity_type TO position_type")
    op.execute("ALTER TABLE opportunities RENAME TO positions")
