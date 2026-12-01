"""Newsletter subscribers + contact messages

Two public-facing inbound tables, neither part of the confirmed/pending
approval workflow (same rationale as `position_applications`):

- `newsletter_subscribers` — a visitor's email + an opaque `unsubscribe_token`
  embedded in every email's one-click unsubscribe link. Single opt-in: the row
  is created straight away and a welcome email is sent. Unsubscribing DELETES
  the row. `last_sent_at` is the per-subscriber digest watermark — set to
  now() at signup so the first weekly digest only covers content published
  after they joined.
- `contact_messages` — every submission of the public Contact form, persisted
  so nothing is lost even if the notification email fails. `handled` mirrors
  `position_applications.reviewed` for a future Lab Head triage view.

Revision ID: 0031
Revises: 0030
Create Date: 2026-08-31

"""
from alembic import op

revision = "0031"
down_revision = "0030"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE newsletter_subscribers (
            id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email             TEXT NOT NULL UNIQUE,
            unsubscribe_token TEXT NOT NULL UNIQUE,
            last_sent_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
            created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        """
        CREATE TABLE contact_messages (
            id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name        TEXT NOT NULL,
            email       TEXT NOT NULL,
            subject     TEXT,
            message     TEXT NOT NULL,
            handled     BOOLEAN NOT NULL DEFAULT false,
            created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    op.execute("CREATE INDEX idx_contact_messages_created_at ON contact_messages (created_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS contact_messages")
    op.execute("DROP TABLE IF EXISTS newsletter_subscribers")
