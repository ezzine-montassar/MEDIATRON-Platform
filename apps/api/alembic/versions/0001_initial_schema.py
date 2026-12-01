"""initial schema — baseline marker for the DB bootstrapped by infra/db/schema.sql

Revision ID: 0001
Revises:
Create Date: 2026-07-28

"""

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Local dev: Postgres applies infra/db/schema.sql itself via
    # docker-entrypoint-initdb.d on first container boot. This revision is a
    # no-op baseline marker — run `alembic stamp 0001` against a DB that
    # already has that schema applied. All future schema changes should be
    # added as new revisions layered on top of this one (and, once ORM
    # models exist, via `alembic revision --autogenerate`).
    pass


def downgrade() -> None:
    pass
