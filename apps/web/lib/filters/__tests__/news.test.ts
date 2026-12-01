import { describe, expect, it } from "vitest";

import {
  buildNewsFacets,
  emptyNewsFilterState,
  matchesNewsFilters,
  NEWS_CATEGORY_LABELS,
  type NewsFilterRow,
} from "@/lib/filters/news";

const rows: NewsFilterRow[] = [
  { title: "Edge AI seminar", excerpt: "", content: "guest talk", category: "seminar", date: "2026-05-01" },
  { title: "Best paper award", excerpt: "IEEE", content: "", category: "award", date: "2025-11-20" },
  { title: "New partnership", excerpt: "", content: "", category: "partnership", date: "2025-02-10" },
];

describe("buildNewsFacets", () => {
  it("builds category options sorted by human label and years newest-first", () => {
    const facets = buildNewsFacets(rows);
    expect(facets.categories.map((c) => c.value)).toEqual(["award", "partnership", "seminar"]);
    expect(facets.categories[0].label).toBe(NEWS_CATEGORY_LABELS.award);
    expect(facets.years.map((y) => y.value)).toEqual(["2026", "2025"]);
  });
});

describe("matchesNewsFilters", () => {
  const empty = emptyNewsFilterState();

  it("filters by category and by year", () => {
    expect(matchesNewsFilters(rows[0], { ...empty, category: "seminar" })).toBe(true);
    expect(matchesNewsFilters(rows[0], { ...empty, category: "award" })).toBe(false);
    expect(matchesNewsFilters(rows[1], { ...empty, year: "2025" })).toBe(true);
    expect(matchesNewsFilters(rows[0], { ...empty, year: "2025" })).toBe(false);
  });

  it("searches title + excerpt + content", () => {
    expect(matchesNewsFilters(rows[0], { ...empty, search: "guest" })).toBe(true);
    expect(matchesNewsFilters(rows[1], { ...empty, search: "ieee" })).toBe(true);
    expect(matchesNewsFilters(rows[2], { ...empty, search: "quantum" })).toBe(false);
  });
});
