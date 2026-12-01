import { describe, expect, it } from "vitest";

import {
  buildOpportunitySelects,
  emptyOpportunityFilterState,
  isOpportunityFilterDirty,
  matchesOpportunityFilters,
  OPPORTUNITY_TYPE_OPTIONS,
} from "@/lib/filters/opportunities";

const row = (over: Partial<Parameters<typeof matchesOpportunityFilters>[0]> = {}) => ({
  title: "PhD position in 5G",
  description: "Work on network slicing",
  type: "phd",
  status: "open",
  ...over,
});

describe("matchesOpportunityFilters", () => {
  const empty = emptyOpportunityFilterState();

  it("passes everything through when the state is empty", () => {
    expect(matchesOpportunityFilters(row(), empty)).toBe(true);
  });

  it("filters by type and status", () => {
    expect(matchesOpportunityFilters(row(), { ...empty, type: "postdoc" })).toBe(false);
    expect(matchesOpportunityFilters(row({ status: "closed" }), { ...empty, status: "open" })).toBe(false);
  });

  it("does a case-insensitive search across title + description", () => {
    expect(matchesOpportunityFilters(row(), { ...empty, search: "SLICING" })).toBe(true);
    expect(matchesOpportunityFilters(row(), { ...empty, search: "robotics" })).toBe(false);
  });
});

describe("buildOpportunitySelects", () => {
  it("exposes a Type and a Status select wired to the patch callback", () => {
    const patched: unknown[] = [];
    const selects = buildOpportunitySelects(emptyOpportunityFilterState(), (p) => patched.push(p));
    expect(selects.map((s) => s.id)).toEqual(["type", "status"]);
    selects[0].onChange("phd");
    expect(patched).toEqual([{ type: "phd" }]);
    expect(selects[0].options).toEqual(OPPORTUNITY_TYPE_OPTIONS);
  });
});

describe("isOpportunityFilterDirty", () => {
  it("tracks divergence from the baseline", () => {
    const base = emptyOpportunityFilterState();
    expect(isOpportunityFilterDirty(base, base)).toBe(false);
    expect(isOpportunityFilterDirty({ ...base, type: "job" }, base)).toBe(true);
  });
});
