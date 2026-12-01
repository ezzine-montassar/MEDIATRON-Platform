"""backfill members.slug for rows created without one

The seed script gave the original roster import slugs, but members added
since then through the admin/lab_head "add member" form got none (MemberCreate
never had a slug field) — those rows 404 on the public /members/{slug} page.
0008 (see models.py) fixes this going forward via a before_insert hook; this
migration is the one-time catch-up for rows that already exist.

Revision ID: 0009
Revises: 0008
Create Date: 2026-08-12

"""
import re
import unicodedata

from alembic import op
import sqlalchemy as sa

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def _slugify(value: str) -> str:
    value = value.lower()
    value = unicodedata.normalize("NFD", value)
    value = "".join(c for c in value if unicodedata.category(c) != "Mn")
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


def upgrade() -> None:
    conn = op.get_bind()
    existing_slugs = {row[0] for row in conn.execute(sa.text("SELECT slug FROM members WHERE slug IS NOT NULL"))}

    rows = conn.execute(sa.text("SELECT id, first_name, last_name FROM members WHERE slug IS NULL")).fetchall()
    for member_id, first_name, last_name in rows:
        base = _slugify(f"{first_name} {last_name}") or "member"
        slug = base
        suffix = 2
        while slug in existing_slugs:
            slug = f"{base}-{suffix}"
            suffix += 1
        existing_slugs.add(slug)
        conn.execute(sa.text("UPDATE members SET slug = :slug WHERE id = :id"), {"slug": slug, "id": member_id})


def downgrade() -> None:
    pass  # backfilling data isn't meaningfully reversible
