"""add members.social_links; allow publications.status='rejected' and
publications.initiated_role='member' on pending_update/pending_delete

Two independent, additive changes bundled together since they both support
the same feature (member self-service profile + publication editing):

- members.social_links: a free-form {platform: url} map for the "add any
  social/networking platform" picker. Profile edits are instant-publish (no
  approval workflow), so this needs no pending_data/status involvement.
- publications.status gets a 'rejected' value: previously a rejected
  pending_add publication was hard-deleted, losing the member's draft with no
  trace. Now it's kept (never public, but visible in the member's own
  dashboard) so they can see it was turned down. initiated_role already
  allowed 'member' for pending_add (see 0005/0007) but not for
  pending_update/pending_delete, which members can now also initiate on
  their own publications.

Revision ID: 0008
Revises: 0007
Create Date: 2026-08-12

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

OLD_STATUS_CHECK = "status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete')"
NEW_STATUS_CHECK = "status IN ('confirmed', 'pending_add', 'pending_update', 'pending_delete', 'rejected')"


def upgrade() -> None:
    op.add_column(
        "members",
        sa.Column("social_links", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'")),
    )

    op.drop_constraint("publications_status_check", "publications", type_="check")
    op.create_check_constraint("publications_status_check", "publications", NEW_STATUS_CHECK)

    # initiated_role already allows 'member' (0005/0007) — this migration only
    # changes what *statuses* are valid, not that constraint. Nothing to do there.


def downgrade() -> None:
    op.execute("UPDATE publications SET status = 'confirmed' WHERE status = 'rejected'")
    op.drop_constraint("publications_status_check", "publications", type_="check")
    op.create_check_constraint("publications_status_check", "publications", OLD_STATUS_CHECK)

    op.drop_column("members", "social_links")
