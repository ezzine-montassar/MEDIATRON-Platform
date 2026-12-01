import type { FilterBarSelect, FilterOption } from "./types";
import { distinctYearOptions, filtersDirty } from "./types";

// Spec Table 15 taxonomy — mirrors components/news/NewsCard.tsx
// (`newsCategoryLabels`); the badge-variant map stays there.
export const NEWS_CATEGORY_LABELS: Record<string, string> = {
  phd_defense: "PhD Defense",
  award: "Award",
  open_opportunity: "Open Opportunity",
  seminar: "Seminar",
  conference: "Conference",
  partnership: "Partnership",
  general: "General",
};

export interface NewsFilterRow {
  title: string;
  excerpt: string;
  content: string;
  category: string;
  /** ISO date string. */
  date: string;
}

function yearOf(date: string): number {
  return new Date(date).getFullYear();
}

export function buildNewsFacets(rows: NewsFilterRow[]): {
  categories: FilterOption[];
  years: FilterOption[];
} {
  return {
    categories: Array.from(new Set(rows.map((r) => r.category)))
      .sort((a, b) => (NEWS_CATEGORY_LABELS[a] ?? a).localeCompare(NEWS_CATEGORY_LABELS[b] ?? b))
      .map((c) => ({ value: c, label: NEWS_CATEGORY_LABELS[c] ?? c })),
    years: distinctYearOptions(rows.map((r) => yearOf(r.date))),
  };
}

export interface NewsFilterState {
  search: string;
  category: string;
  year: string;
}

export function emptyNewsFilterState(): NewsFilterState {
  return { search: "", category: "all", year: "all" };
}

export function buildNewsSelects(
  state: NewsFilterState,
  patch: (next: Partial<NewsFilterState>) => void,
  facets: { categories: FilterOption[]; years: FilterOption[] },
): FilterBarSelect[] {
  return [
    {
      id: "year",
      label: "Year",
      value: state.year,
      onChange: (v) => patch({ year: v }),
      allLabel: "All years",
      options: facets.years,
    },
    {
      id: "category",
      label: "Category",
      value: state.category,
      onChange: (v) => patch({ category: v }),
      allLabel: "All categories",
      options: facets.categories,
    },
  ];
}

export function matchesNewsFilters(row: NewsFilterRow, s: NewsFilterState): boolean {
  if (s.category !== "all" && row.category !== s.category) return false;
  if (s.year !== "all" && String(yearOf(row.date)) !== s.year) return false;
  const q = s.search.trim().toLowerCase();
  if (q && !`${row.title} ${row.excerpt} ${row.content}`.toLowerCase().includes(q)) return false;
  return true;
}

export function isNewsFilterDirty(state: NewsFilterState, baseline: NewsFilterState): boolean {
  return filtersDirty(state, baseline);
}
