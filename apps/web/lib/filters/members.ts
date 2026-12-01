import type { FilterBarSelect, FilterOption } from "./types";
import { filtersDirty } from "./types";

// Role labels mirror components/members/MemberCard.tsx (`categoryLabels`); the
// badge-variant map stays there. Order is the directory's role hierarchy.
export const MEMBER_ROLE_OPTIONS: FilterOption[] = [
  { value: "professor", label: "Professor" },
  { value: "associate_professor", label: "Associate Professor" },
  { value: "assistant_professor", label: "Assistant Professor" },
  { value: "doctor", label: "Doctor" },
  { value: "phd_student", label: "PhD Student" },
];

export const MEMBER_STATUS_OPTIONS: FilterOption[] = [
  { value: "active", label: "Active" },
  { value: "alumni", label: "Alumni" },
  { value: "in_memoriam", label: "In Memoriam" },
];

// Directory role hierarchy for sorting *and* the titled blocks the member
// listings render — Professors first, down to PhD Students; anyone outside
// the hierarchy (engineers, technical/admin staff) sorts and groups last.
// Keys match `Member.category`; labels are the (plural) block titles used by
// both the public directory and the admin table.
export const MEMBER_ROLE_GROUPS: { key: string; label: string }[] = [
  { key: "professor", label: "Professors" },
  { key: "associate_professor", label: "Associate Professors" },
  { key: "assistant_professor", label: "Assistant Professors" },
  { key: "doctor", label: "Doctors" },
  { key: "phd_student", label: "PhD Students" },
  { key: "other", label: "Research Engineers & Staff" },
];

export const MEMBER_ROLE_RANK: Record<string, number> = {
  professor: 0,
  associate_professor: 1,
  assistant_professor: 2,
  doctor: 3,
  phd_student: 4,
};

/** Bucket key for a member's category — the category itself when it's in the
 * role hierarchy, otherwise "other" (engineers, technical/admin staff). */
export function memberRoleGroupKey(category: string | null | undefined): string {
  return category && MEMBER_ROLE_RANK[category] != null ? category : "other";
}

/** Compare two members by role rank, then name — the directory's default
 * order. Rows outside the hierarchy fall to the end. */
export function compareMembersByRoleThenName(
  a: { category: string | null | undefined; name: string },
  b: { category: string | null | undefined; name: string },
): number {
  const rankA = MEMBER_ROLE_RANK[memberRoleGroupKey(a.category)] ?? 5;
  const rankB = MEMBER_ROLE_RANK[memberRoleGroupKey(b.category)] ?? 5;
  if (rankA !== rankB) return rankA - rankB;
  return a.name.localeCompare(b.name);
}

/** Split a list into the directory's role blocks, in hierarchy order,
 * dropping empty ones. Each block's members keep the order they came in, so
 * pass an already name-sorted list for alphabetical blocks. */
export function groupMembersByRole<T>(
  rows: T[],
  categoryOf: (row: T) => string | null | undefined,
): { key: string; label: string; members: T[] }[] {
  const buckets = new Map<string, T[]>();
  for (const row of rows) {
    const key = memberRoleGroupKey(categoryOf(row));
    const bucket = buckets.get(key);
    if (bucket) bucket.push(row);
    else buckets.set(key, [row]);
  }
  return MEMBER_ROLE_GROUPS.map((g) => ({ ...g, members: buckets.get(g.key) ?? [] })).filter(
    (g) => g.members.length > 0,
  );
}

export interface MemberFilterRow {
  name: string;
  title: string;
  category: string | null;
  status: string;
  axisIds: string[];
  email?: string;
  /** admin-only facet — not present on the public `Member` display type. */
  institution?: string | null;
}

export function buildMemberFacets(rows: MemberFilterRow[]): { institutions: FilterOption[] } {
  return {
    institutions: Array.from(
      new Set(rows.map((r) => r.institution).filter((i): i is string => Boolean(i))),
    )
      .sort()
      .map((i) => ({ value: i, label: i })),
  };
}

export interface MemberFilterState {
  search: string;
  role: string;
  axis: string;
  status: string;
  /** admin-only */
  institution: string;
}

export function emptyMemberFilterState(seed?: {
  category?: string | null;
  status?: string;
}): MemberFilterState {
  return {
    search: "",
    role: seed?.category || "all",
    axis: "all",
    status: seed?.status || "all",
    institution: "all",
  };
}

export function buildMemberSelects(
  state: MemberFilterState,
  patch: (next: Partial<MemberFilterState>) => void,
  opts: {
    axes: FilterOption[];
    /** The public directory omits Status (Active is implied, In Memoriam has
     * its own block) — pass false to drop that select. */
    includeStatus?: boolean;
    /** admin only — when given, adds the Institution select after a divider. */
    institutions?: FilterOption[];
  },
): FilterBarSelect[] {
  const selects: FilterBarSelect[] = [
    {
      id: "role",
      label: "Role",
      value: state.role,
      onChange: (v) => patch({ role: v }),
      allLabel: "All roles",
      options: MEMBER_ROLE_OPTIONS,
    },
    {
      id: "axis",
      label: "Research axis",
      value: state.axis,
      onChange: (v) => patch({ axis: v }),
      allLabel: "All research axes",
      options: opts.axes,
    },
  ];
  if (opts.includeStatus !== false) {
    selects.push({
      id: "status",
      label: "Status",
      value: state.status,
      onChange: (v) => patch({ status: v }),
      allLabel: "All statuses",
      options: MEMBER_STATUS_OPTIONS,
    });
  }
  if (opts.institutions) {
    selects.push({
      id: "institution",
      label: "Institution",
      value: state.institution,
      onChange: (v) => patch({ institution: v }),
      allLabel: "All institutions",
      options: opts.institutions,
      group: "admin",
    });
  }
  return selects;
}

export function matchesMemberFilters(row: MemberFilterRow, s: MemberFilterState): boolean {
  if (s.role !== "all" && row.category !== s.role) return false;
  if (s.axis !== "all" && !row.axisIds.includes(s.axis)) return false;
  if (s.status !== "all" && row.status !== s.status) return false;
  if (s.institution !== "all" && row.institution !== s.institution) return false;
  const q = s.search.trim().toLowerCase();
  if (q && !`${row.name} ${row.title} ${row.email ?? ""}`.toLowerCase().includes(q)) return false;
  return true;
}

export function isMemberFilterDirty(state: MemberFilterState, baseline: MemberFilterState): boolean {
  return filtersDirty(state, baseline);
}
