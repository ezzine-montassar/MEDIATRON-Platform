"""add otp_codes table for email-based 2FA on registration and login

Revision ID: 0002
Revises: 0001
Create Date: 2026-07-28

"""
import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "otp_codes",
        sa.Column("id", sa.dialects.postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("email", sa.Text, nullable=False),
        sa.Column("purpose", sa.Text, nullable=False),
        sa.Column("code_hash", sa.Text, nullable=False),
        sa.Column("attempts", sa.SmallInteger, nullable=False, server_default="0"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("purpose IN ('registration', 'login')", name="otp_codes_purpose_check"),
    )
    op.create_index("idx_otp_codes_email_purpose", "otp_codes", ["email", "purpose"])


def downgrade() -> None:
    op.drop_index("idx_otp_codes_email_purpose", table_name="otp_codes")
    op.drop_table("otp_codes")
