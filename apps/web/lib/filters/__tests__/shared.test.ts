import { describe, expect, it } from "vitest";

import { distinctYearOptions, filtersDirty } from "@/lib/filters/types";

describe("distinctYearOptions", () => {
  it("de-duplicates, drops nullish/NaN and sorts newest first", () => {
    expect(distinctYearOptions([2021, 2023, 2021, null, undefined, NaN, 2022])).toEqual([
      { value: "2023", label: "2023" },
      { value: "2022", label: "2022" },
      { value: "2021", label: "2021" },
    ]);
  });

  it("returns an empty list when there are no usable years", () => {
    expect(distinctYearOptions([null, undefined, NaN])).toEqual([]);
  });
});

describe("filtersDirty", () => {
  it("is false when state equals baseline", () => {
    const base = { search: "", type: "all", year: "all" };
    expect(filtersDirty({ ...base }, base)).toBe(false);
  });

  it("ignores surrounding whitespace on string fields", () => {
    const base = { search: "", type: "all" };
    expect(filtersDirty({ search: "   ", type: "all" }, base)).toBe(false);
    expect(filtersDirty({ search: " 5g ", type: "all" }, base)).toBe(true);
  });

  it("detects a changed non-string field", () => {
    const base = { page: 1, open: false };
    expect(filtersDirty({ page: 2, open: false }, base)).toBe(true);
    expect(filtersDirty({ page: 1, open: true }, base)).toBe(true);
  });
});
