import { describe, expect, it } from "vitest";

import {
  buildPublicationFacets,
  emptyPublicationFilterState,
  matchesPublicationFilters,
  sortPublications,
  toPublicationFilterRow,
  type PublicationFilterRow,
} from "@/lib/filters/publications";

const row = (over: Partial<PublicationFilterRow> = {}): PublicationFilterRow => ({
  title: "Network slicing for 5G",
  authors: ["N. Mabrouk", "J. Doe"],
  venue: "IEEE ComMag",
  doi: "10.1/abc",
  type: "journal",
  classification: "Q1",
  year: 2024,
  authorEntries: [
    { name: "N. Mabrouk", isLabMember: true, memberSlug: "nourhene-mabrouk" },
    { name: "J. Doe", isLabMember: false, memberSlug: null },
  ],
  ...over,
});

describe("toPublicationFilterRow", () => {
  it("derives venue, year, classification and lab-member author entries", () => {
    const mapped = toPublicationFilterRow({
      title: "T",
      authors: [{ name: "A", member_id: "1", member_slug: "a" }],
      journal_name: null,
      conference_name: "GLOBECOM",
      publisher: null,
      doi: null,
      type: "conference",
      quartile: null,
      classification: "A",
      publication_date: "2023-06-01",
    });
    expect(mapped.venue).toBe("GLOBECOM");
    expect(mapped.year).toBe(2023);
    expect(mapped.classification).toBe("A");
    expect(mapped.authorEntries?.[0]).toEqual({ name: "A", isLabMember: true, memberSlug: "a" });
  });
});

describe("buildPublicationFacets", () => {
  it("collects classifications, lab members and always pins 2025/2026 in years", () => {
    const facets = buildPublicationFacets([row(), row({ classification: "Q2", year: 2019 })]);
    expect(facets.classifications.map((c) => c.value)).toEqual(["Q1", "Q2"]);
    expect(facets.members.map((m) => m.value)).toEqual(["nourhene-mabrouk"]);
    expect(facets.years.map((y) => y.value)).toEqual(["2026", "2025", "2024", "2019"]);
  });
});

describe("matchesPublicationFilters", () => {
  const empty = emptyPublicationFilterState();

  it("filters by type, classification, member slug and a year range", () => {
    expect(matchesPublicationFilters(row(), { ...empty, type: "conference" })).toBe(false);
    expect(matchesPublicationFilters(row(), { ...empty, classification: "Q2" })).toBe(false);
    expect(matchesPublicationFilters(row(), { ...empty, member: "nourhene-mabrouk" })).toBe(true);
    expect(matchesPublicationFilters(row(), { ...empty, member: "someone-else" })).toBe(false);
    expect(matchesPublicationFilters(row(), { ...empty, fromYear: "2025" })).toBe(false);
    expect(matchesPublicationFilters(row(), { ...empty, toYear: "2024" })).toBe(true);
  });

  it("searches title, authors, venue and doi", () => {
    expect(matchesPublicationFilters(row(), { ...empty, search: "mabrouk" })).toBe(true);
    expect(matchesPublicationFilters(row(), { ...empty, search: "commag" })).toBe(true);
    expect(matchesPublicationFilters(row(), { ...empty, search: "10.1/abc" })).toBe(true);
    expect(matchesPublicationFilters(row(), { ...empty, search: "blockchain" })).toBe(false);
  });
});

describe("sortPublications", () => {
  it("orders by year and sinks rows with no year", () => {
    const rows = [{ year: 2020 }, { year: null }, { year: 2024 }];
    expect(sortPublications(rows, { sort: "desc" }).map((r) => r.year)).toEqual([2024, 2020, null]);
    expect(sortPublications(rows, { sort: "asc" }).map((r) => r.year)).toEqual([2020, 2024, null]);
  });
});
