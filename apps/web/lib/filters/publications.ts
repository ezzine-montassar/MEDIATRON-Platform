import type { FilterBarSelect, FilterOption } from "./types";
import { distinctYearOptions, filtersDirty } from "./types";

// Labels match the public badge vocabulary in
// components/publications/PublicationRow.tsx (`typeLabels`); the badge-variant
// map stays there.
export const PUBLICATION_TYPE_OPTIONS: FilterOption[] = [
  { value: "journal", label: "Journal" },
  { value: "conference", label: "Conference" },
  { value: "book_chapter", label: "Book Chapter" },
  { value: "preprint", label: "Preprint" },
];

export type PublicationSort = "desc" | "asc";

export const PUBLICATION_SORT_OPTIONS: FilterOption[] = [
  { value: "desc", label: "Year (newest)" },
  { value: "asc", label: "Year (oldest)" },
];

/** Minimal shape the publication filters read. `Publication` (lib/data/types)
 * is a structural super-set, so the public listing passes its rows straight
 * through; the admin section maps `PublicationApiOut` via `toPublicationFilterRow`. */
export interface PublicationFilterRow {
  title: string;
  authors: string[];
  venue: string;
  doi?: string | null;
  type: string;
  classification?: string | null;
  year: number | null;
  authorEntries?: { name: string; isLabMember?: boolean; memberSlug: string | null }[];
}

export function toPublicationFilterRow(p: {
  title: string;
  authors: { name: string; member_id: string | null; member_slug: string | null }[];
  journal_name: string | null;
  conference_name: string | null;
  publisher: string | null;
  doi: string | null;
  type: string;
  quartile: string | null;
  classification: string | null;
  publication_date: string | null;
}): PublicationFilterRow {
  return {
    title: p.title,
    authors: p.authors.map((a) => a.name),
    venue: p.journal_name || p.conference_name || p.publisher || "",
    doi: p.doi,
    type: p.type,
    classification: p.quartile ?? p.classification ?? null,
    year: p.publication_date ? new Date(p.publication_date).getFullYear() : null,
    authorEntries: p.authors.map((a) => ({
      name: a.name,
      isLabMember: a.member_id != null,
      memberSlug: a.member_slug,
    })),
  };
}

export interface PublicationFacets {
  classifications: FilterOption[];
  members: FilterOption[];
  years: FilterOption[];
}

export function buildPublicationFacets(rows: PublicationFilterRow[]): PublicationFacets {
  const membersBySlug = new Map<string, string>();
  for (const row of rows) {
    for (const author of row.authorEntries ?? []) {
      if (author.isLabMember && author.memberSlug) membersBySlug.set(author.memberSlug, author.name);
    }
  }
  return {
    classifications: Array.from(
      new Set(rows.map((r) => r.classification).filter((c): c is string => Boolean(c))),
    )
      .sort()
      .map((c) => ({ value: c, label: c })),
    members: Array.from(membersBySlug.entries())
      .sort(([, a], [, b]) => a.localeCompare(b))
      .map(([value, label]) => ({ value, label })),
    // 2025/2026 are pinned in even with no publications yet, so the lab can
    // filter for "this year" as soon as it starts, not once the first paper lands.
    years: distinctYearOptions([...rows.map((r) => r.year), 2025, 2026]),
  };
}

export interface PublicationFilterState {
  search: string;
  type: string;
  classification: string;
  member: string;
  fromYear: string;
  toYear: string;
  sort: PublicationSort;
}

export function emptyPublicationFilterState(seed?: { year?: string | null }): PublicationFilterState {
  const year = seed?.year || "all";
  return {
    search: "",
    type: "all",
    classification: "all",
    member: "all",
    fromYear: year,
    toYear: year,
    sort: "desc",
  };
}

/** The filters visitors get. The admin section spreads this and appends its
 * own approval-status select (`group: "admin"`). */
export function buildPublicationSelects(
  state: PublicationFilterState,
  patch: (next: Partial<PublicationFilterState>) => void,
  facets: PublicationFacets,
): FilterBarSelect[] {
  return [
    {
      id: "type",
      label: "Type",
      value: state.type,
      onChange: (v) => patch({ type: v }),
      allLabel: "All types",
      options: PUBLICATION_TYPE_OPTIONS,
    },
    {
      id: "classification",
      label: "Classification",
      value: state.classification,
      onChange: (v) => patch({ classification: v }),
      allLabel: "All classifications",
      options: facets.classifications,
    },
    {
      id: "member",
      label: "Lab member",
      value: state.member,
      onChange: (v) => patch({ member: v }),
      allLabel: "All members",
      options: facets.members,
    },
    {
      id: "fromYear",
      label: "Year from",
      value: state.fromYear,
      onChange: (v) => patch({ fromYear: v }),
      allLabel: "Any year",
      options: facets.years,
    },
    {
      id: "toYear",
      label: "Year to",
      value: state.toYear,
      onChange: (v) => patch({ toYear: v }),
      allLabel: "Any year",
      options: facets.years,
    },
  ];
}

export function matchesPublicationFilters(row: PublicationFilterRow, s: PublicationFilterState): boolean {
  if (s.type !== "all" && row.type !== s.type) return false;
  if (s.classification !== "all" && row.classification !== s.classification) return false;
  if (s.member !== "all" && !(row.authorEntries ?? []).some((a) => a.memberSlug === s.member)) return false;
  if (s.fromYear !== "all" && (row.year == null || row.year < Number(s.fromYear))) return false;
  if (s.toYear !== "all" && (row.year == null || row.year > Number(s.toYear))) return false;
  const q = s.search.trim().toLowerCase();
  if (q) {
    const haystack = [row.title, ...row.authors, row.venue, row.doi]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

/** Sort by year, honouring `state.sort`; rows with no year sink to the bottom.
 * `getYear` lets the admin section sort raw `PublicationApiOut` rows too. */
export function sortPublicationsBy<T>(
  rows: T[],
  getYear: (row: T) => number | null,
  s: Pick<PublicationFilterState, "sort">,
): T[] {
  return [...rows].sort((a, b) => {
    const ya = getYear(a);
    const yb = getYear(b);
    if (ya == null) return 1;
    if (yb == null) return -1;
    return s.sort === "desc" ? yb - ya : ya - yb;
  });
}

export function sortPublications<T extends { year: number | null }>(
  rows: T[],
  s: Pick<PublicationFilterState, "sort">,
): T[] {
  return sortPublicationsBy(rows, (r) => r.year, s);
}

export function isPublicationFilterDirty(
  state: PublicationFilterState,
  baseline: PublicationFilterState,
): boolean {
  return filtersDirty(state, baseline);
}
