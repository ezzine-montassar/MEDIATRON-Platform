"""Scopus metadata columns + project/event participant join tables

Adds the fields needed to adopt the richer Scopus-derived workbook
export: citation counts, Scopus identifiers, open-access status and
page/issue/article-number on publications; a Scopus author id + document
count on members; a Scopus author id for external (non-member) co-authors;
and two new join tables (project_members, event_members) since the Excel's
projet_membre_postgres/manifestation_membre_postgres sheets have no existing
home in the schema — projects/events previously only had a single
coordinator/speaker name, not a participant list.

Also widens two CHECK constraints so real Excel values fit:
projects.category gains 'international' (Excel only has International/
National, which doesn't match the existing national/bilateral/multilateral
set) and events.event_type gains the six event categories the Excel actually
uses beyond the original five (forum, scientific-day, meeting, research-day,
symposium, transfer-day).

Revision ID: 0010
Revises: 0009
Create Date: 2026-08-15

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None

EVENT_TYPES_OLD = "'seminar', 'workshop', 'defense', 'conference', 'call-for-papers'"
EVENT_TYPES_NEW = (
    "'seminar', 'workshop', 'defense', 'conference', 'call-for-papers', "
    "'forum', 'scientific-day', 'meeting', 'research-day', 'symposium', 'transfer-day'"
)

PROJECT_CATEGORIES_OLD = "'national', 'bilateral', 'multilateral'"
PROJECT_CATEGORIES_NEW = "'national', 'bilateral', 'multilateral', 'international'"


def upgrade() -> None:
    op.add_column("members", sa.Column("scopus_author_id", sa.Text(), nullable=True))
    op.add_column("members", sa.Column("scopus_document_count", sa.Integer(), nullable=True))

    op.add_column("publications", sa.Column("citation_count", sa.Integer(), nullable=True))
    op.add_column("publications", sa.Column("scopus_eid", sa.Text(), nullable=True))
    op.add_column("publications", sa.Column("scopus_url", sa.Text(), nullable=True))
    op.add_column("publications", sa.Column("open_access_type", sa.Text(), nullable=True))
    op.add_column("publications", sa.Column("issue", sa.Text(), nullable=True))
    op.add_column("publications", sa.Column("article_number", sa.Text(), nullable=True))
    op.add_column("publications", sa.Column("page_start", sa.Text(), nullable=True))
    op.add_column("publications", sa.Column("page_end", sa.Text(), nullable=True))

    op.add_column("publication_authors", sa.Column("external_scopus_author_id", sa.Text(), nullable=True))

    op.drop_constraint("projects_category_check", "projects", type_="check")
    op.create_check_constraint("projects_category_check", "projects", f"category IN ({PROJECT_CATEGORIES_NEW})")

    op.drop_constraint("events_event_type_check", "events", type_="check")
    op.create_check_constraint("events_event_type_check", "events", f"event_type IN ({EVENT_TYPES_NEW})")

    op.create_table(
        "project_members",
        sa.Column("project_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("member_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("members.id", ondelete="CASCADE"), primary_key=True),
    )
    op.create_table(
        "event_members",
        sa.Column("event_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("events.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("member_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("members.id", ondelete="CASCADE"), primary_key=True),
    )


def downgrade() -> None:
    op.drop_table("event_members")
    op.drop_table("project_members")

    op.drop_constraint("events_event_type_check", "events", type_="check")
    op.create_check_constraint("events_event_type_check", "events", f"event_type IN ({EVENT_TYPES_OLD})")

    op.drop_constraint("projects_category_check", "projects", type_="check")
    op.create_check_constraint("projects_category_check", "projects", f"category IN ({PROJECT_CATEGORIES_OLD})")

    op.drop_column("publication_authors", "external_scopus_author_id")

    op.drop_column("publications", "page_end")
    op.drop_column("publications", "page_start")
    op.drop_column("publications", "article_number")
    op.drop_column("publications", "issue")
    op.drop_column("publications", "open_access_type")
    op.drop_column("publications", "scopus_url")
    op.drop_column("publications", "scopus_eid")
    op.drop_column("publications", "citation_count")

    op.drop_column("members", "scopus_document_count")
    op.drop_column("members", "scopus_author_id")
