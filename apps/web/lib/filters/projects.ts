import type { FilterBarSelect, FilterOption } from "./types";
import { distinctYearOptions, filtersDirty } from "./types";

// Labels mirror components/projects/ProjectCard.tsx (`statusLabels` /
// `categoryLabels`); the badge-variant map stays there.
export const PROJECT_STATUS_OPTIONS: FilterOption[] = [
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
  { value: "upcoming", label: "Upcoming" },
];

export const PROJECT_FUNDING_OPTIONS: FilterOption[] = [
  { value: "national", label: "National" },
  { value: "bilateral", label: "Bilateral" },
  { value: "multilateral", label: "Multilateral" },
  { value: "international", label: "International" },
];

export interface ProjectFilterRow {
  title: string;
  summary: string;
  description: string;
  status: string | null;
  category: string | null;
  axisId: string | null;
  startYear: number | null;
  /** member + coordinator ids that count for the "member" filter. */
  memberIds: string[];
  tags: string[];
}

export function buildProjectFacets(
  rows: ProjectFilterRow[],
  axes: FilterOption[],
  members: FilterOption[],
): { axes: FilterOption[]; members: FilterOption[]; years: FilterOption[] } {
  return {
    axes,
    members,
    years: distinctYearOptions(rows.map((r) => r.startYear)),
  };
}

export interface ProjectFilterState {
  search: string;
  status: string;
  funding: string;
  axis: string;
  member: string;
  year: string;
}

export function emptyProjectFilterState(seed?: { status?: string | null }): ProjectFilterState {
  return {
    search: "",
    status: seed?.status || "all",
    funding: "all",
    axis: "all",
    member: "all",
    year: "all",
  };
}

export function buildProjectSelects(
  state: ProjectFilterState,
  patch: (next: Partial<ProjectFilterState>) => void,
  facets: { axes: FilterOption[]; members: FilterOption[]; years: FilterOption[] },
): FilterBarSelect[] {
  return [
    {
      id: "status",
      label: "Status",
      value: state.status,
      onChange: (v) => patch({ status: v }),
      allLabel: "All statuses",
      options: PROJECT_STATUS_OPTIONS,
    },
    {
      id: "funding",
      label: "Funding type",
      value: state.funding,
      onChange: (v) => patch({ funding: v }),
      allLabel: "All funding types",
      options: PROJECT_FUNDING_OPTIONS,
    },
    {
      id: "axis",
      label: "Research axis",
      value: state.axis,
      onChange: (v) => patch({ axis: v }),
      allLabel: "All research axes",
      options: facets.axes,
    },
    {
      id: "member",
      label: "Member",
      value: state.member,
      onChange: (v) => patch({ member: v }),
      allLabel: "All members",
      options: facets.members,
    },
    {
      id: "year",
      label: "Start year",
      value: state.year,
      onChange: (v) => patch({ year: v }),
      allLabel: "Any year",
      options: facets.years,
    },
  ];
}

export function matchesProjectFilters(row: ProjectFilterRow, s: ProjectFilterState): boolean {
  if (s.status !== "all" && row.status !== s.status) return false;
  if (s.funding !== "all" && row.category !== s.funding) return false;
  if (s.axis !== "all" && row.axisId !== s.axis) return false;
  if (s.member !== "all" && !row.memberIds.includes(s.member)) return false;
  if (s.year !== "all" && String(row.startYear ?? "") !== s.year) return false;
  const q = s.search.trim().toLowerCase();
  if (
    q &&
    !`${row.title} ${row.summary} ${row.description} ${row.tags.join(" ")}`.toLowerCase().includes(q)
  ) {
    return false;
  }
  return true;
}

export function isProjectFilterDirty(state: ProjectFilterState, baseline: ProjectFilterState): boolean {
  return filtersDirty(state, baseline);
}
