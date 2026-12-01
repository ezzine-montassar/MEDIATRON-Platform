import type { FilterBarSelect, FilterOption } from "./types";
import { filtersDirty } from "./types";

// Filter categories keyed by the DB `opportunity_type` enum. The public card
// (components/opportunities/OpportunitiesListing.tsx) shows fuller labels —
// "PhD position", "Summer internship" for a summer-dated internship, etc. — but
// filtering stays on these four canonical buckets.
export const OPPORTUNITY_TYPE_OPTIONS: FilterOption[] = [
  { value: "phd", label: "PhD" },
  { value: "postdoc", label: "Postdoc" },
  { value: "internship", label: "Internship" },
  { value: "job", label: "Job" },
];

export const OPPORTUNITY_STATUS_OPTIONS: FilterOption[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

export interface OpportunityFilterRow {
  title: string;
  description: string;
  type: string;
  status: string;
}

export interface OpportunityFilterState {
  search: string;
  type: string;
  status: string;
}

export function emptyOpportunityFilterState(): OpportunityFilterState {
  return { search: "", type: "all", status: "all" };
}

export function buildOpportunitySelects(
  state: OpportunityFilterState,
  patch: (next: Partial<OpportunityFilterState>) => void,
): FilterBarSelect[] {
  return [
    {
      id: "type",
      label: "Type",
      value: state.type,
      onChange: (v) => patch({ type: v }),
      allLabel: "All types",
      options: OPPORTUNITY_TYPE_OPTIONS,
    },
    {
      id: "status",
      label: "Status",
      value: state.status,
      onChange: (v) => patch({ status: v }),
      allLabel: "All statuses",
      options: OPPORTUNITY_STATUS_OPTIONS,
    },
  ];
}

export function matchesOpportunityFilters(row: OpportunityFilterRow, s: OpportunityFilterState): boolean {
  if (s.type !== "all" && row.type !== s.type) return false;
  if (s.status !== "all" && row.status !== s.status) return false;
  const q = s.search.trim().toLowerCase();
  if (q && !`${row.title} ${row.description}`.toLowerCase().includes(q)) return false;
  return true;
}

export function isOpportunityFilterDirty(
  state: OpportunityFilterState,
  baseline: OpportunityFilterState,
): boolean {
  return filtersDirty(state, baseline);
}
