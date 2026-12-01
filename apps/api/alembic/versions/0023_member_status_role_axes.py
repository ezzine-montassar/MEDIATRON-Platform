"""Members-page spec alignment: real member_status, academic-role category, member<->axis links

Three independent changes, bundled because they all come from the same
gap-analysis against the Members-page spec (report Section 3.3):

1. `members.is_active` (boolean) becomes `members.member_status`
   ('active' | 'alumni' | 'in_memoriam') + a new `death_date` — Table 6 needs
   a real, distinct "In Memoriam" state (deceased, shown with a birth-death
   year range) instead of the same boolean that also meant "left the lab".
   Existing is_active=false rows become 'alumni' (nobody was flagged deceased
   before this, so no row can become 'in_memoriam' automatically).

2. `members.category` moves from a job-type bucket (faculty/postdoc/phd/
   engineer/staff/alumni) to the spec's 5-role academic hierarchy
   (professor/associate_professor/assistant_professor/doctor/phd_student),
   used for the Table 6 "by role" filter and default hierarchy sort. Existing
   rows are remapped from their free-text `grade` (kept as-is for display).
   Grades with no equivalent in the 5-role table (Ingenieur, Technologue) are
   left uncategorized (NULL) — they keep their `grade` text and still appear
   in the directory, just without a role badge or a slot in the hierarchy
   sort, since the spec's role list doesn't define one for them.

3. A `member_research_axes` join table backs the new "by research axis"
   filter (Table 6), plus a matching seed of the 4 real axes into
   `research_axes` (previously empty — the public Research/Projects/
   Publications pages render a hardcoded list instead of reading this table;
   left as-is, out of scope here).

Revision ID: 0023
Revises: 0022
Create Date: 2026-08-26

"""
from alembic import op
from sqlalchemy import text

revision = "0023"
down_revision = "0022"
branch_labels = None
depends_on = None

# grade -> new category, for the remap in `upgrade()`. Grades not listed here
# (Ingenieur, Technologue, NULL) end up uncategorized.
GRADE_TO_ROLE = {
    "Professeur": "professor",
    "Maitre de Conference": "associate_professor",
    "Maitre-assistant": "assistant_professor",
    "Assistant Professor": "assistant_professor",
    "Assistant": "assistant_professor",
    "Postdoctorant": "doctor",
}


def upgrade() -> None:
    # --- 1. member_status + death_date, replacing is_active ---
    op.execute("ALTER TABLE members ADD COLUMN member_status TEXT NOT NULL DEFAULT 'active'")
    op.execute("ALTER TABLE members ADD COLUMN death_date DATE")
    op.execute("UPDATE members SET member_status = 'alumni' WHERE is_active = false")
    op.execute("ALTER TABLE members DROP COLUMN is_active")
    op.create_check_constraint(
        "members_member_status_check", "members", "member_status IN ('active', 'alumni', 'in_memoriam')"
    )

    # --- 2. category: job-type bucket -> 5-role academic hierarchy ---
    op.drop_constraint("members_category_check", "members", type_="check")
    bind = op.get_bind()
    for grade, role in GRADE_TO_ROLE.items():
        bind.execute(text("UPDATE members SET category = :role WHERE grade = :grade"), {"role": role, "grade": grade})
    # 'Doctorant' -> phd_student regardless of prior category — one row had
    # category NULL despite grade = 'Doctorant' (a pre-existing data gap).
    op.execute("UPDATE members SET category = 'phd_student' WHERE grade = 'Doctorant'")
    op.execute(
        "UPDATE members SET category = NULL WHERE category IS NOT NULL AND category NOT IN "
        "('professor', 'associate_professor', 'assistant_professor', 'doctor', 'phd_student')"
    )
    op.create_check_constraint(
        "members_category_check",
        "members",
        "category IN ('professor', 'associate_professor', 'assistant_professor', 'doctor', 'phd_student')",
    )

    # --- 3. member <-> research axis links + seed the 4 real axes ---
    op.execute(
        """
        CREATE TABLE member_research_axes (
            member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
            axis_id   UUID NOT NULL REFERENCES research_axes(id) ON DELETE CASCADE,
            PRIMARY KEY (member_id, axis_id)
        )
        """
    )
    op.execute(
        """
        INSERT INTO research_axes (id, slug, title, short_title, description, keywords, accent) VALUES
        (gen_random_uuid(), 'mobility-and-qos-management', 'Mobility and QoS Management in Networks',
         'Mobility & QoS',
         'Designing mechanisms that preserve quality of service as users and devices move across '
         'heterogeneous mobile networks — switching between macro cells, small cells, and different '
         'radio access technologies without the connection ever feeling the seam. Work spans handover '
         'optimization, mobility-aware resource allocation, and prediction models that let the network '
         'prepare for where a user is headed next.',
         ARRAY['Handover', 'QoS', 'Heterogeneous Networks', 'Mobility Prediction'], 'lime'),
        (gen_random_uuid(), 'radio-network-planning-and-optimization', 'Radio Network Planning and Optimization',
         'Radio Planning',
         'Modeling and optimizing radio access network deployments so that coverage, capacity, and '
         'interference stay balanced as networks densify. This covers where to place base stations for '
         'reliable coverage, how to allocate spectrum and power to serve more users per cell, and how to '
         'coordinate neighboring cells so their signals reinforce rather than interfere — for today''s '
         'networks and the denser architectures 6G will demand.',
         ARRAY['Coverage Planning', 'Capacity Optimization', 'Interference Management', 'RAN'], 'cyan'),
        (gen_random_uuid(), 'telecom-services-engineering', 'Telecom Services Engineering',
         'Services Engineering',
         'Engineering the software and orchestration layers that deliver telecom services reliably at '
         'scale. Research covers service composition, network functions virtualization — running what '
         'used to be dedicated hardware as software — and network slicing, which partitions one physical '
         'network into several virtual ones, each tuned to a specific service''s latency, bandwidth, or '
         'reliability needs.',
         ARRAY['Network Slicing', 'NFV', 'Service Orchestration', 'Virtualization'], 'lime'),
        (gen_random_uuid(), 'radio-interface-optimization', 'Radio Interface Optimization for Mobile Radio Networks',
         'Radio Interface',
         'Improving the physical and MAC layer performance of mobile radio interfaces — the point where '
         'data actually crosses the airwaves. Work targets spectral efficiency, beamforming that focuses '
         'a signal precisely on its intended receiver, and waveform design for 5G, B5G, and 6G systems, '
         'aimed at cutting latency and improving robustness under real-world interference.',
         ARRAY['Spectral Efficiency', 'MAC Layer', '5G/6G Waveforms', 'Beamforming'], 'cyan')
        """
    )


def downgrade() -> None:
    op.execute("DELETE FROM research_axes WHERE slug IN ("
               "'mobility-and-qos-management', 'radio-network-planning-and-optimization', "
               "'telecom-services-engineering', 'radio-interface-optimization')")
    op.execute("DROP TABLE IF EXISTS member_research_axes")

    op.drop_constraint("members_category_check", "members", type_="check")
    op.execute(
        "UPDATE members SET category = 'faculty' WHERE category IN "
        "('professor', 'associate_professor', 'assistant_professor')"
    )
    op.execute("UPDATE members SET category = 'postdoc' WHERE category = 'doctor'")
    op.execute("UPDATE members SET category = 'phd' WHERE category = 'phd_student'")
    op.create_check_constraint(
        "members_category_check", "members", "category IN ('faculty', 'postdoc', 'phd', 'engineer', 'staff', 'alumni')"
    )

    op.drop_constraint("members_member_status_check", "members", type_="check")
    op.execute("ALTER TABLE members ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true")
    op.execute("UPDATE members SET is_active = false WHERE member_status IN ('alumni', 'in_memoriam')")
    op.execute("ALTER TABLE members DROP COLUMN member_status")
    op.execute("ALTER TABLE members DROP COLUMN death_date")
