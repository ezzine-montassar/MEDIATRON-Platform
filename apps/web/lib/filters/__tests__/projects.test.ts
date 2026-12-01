import { describe, expect, it } from "vitest";

import {
  emptyProjectFilterState,
  matchesProjectFilters,
  type ProjectFilterRow,
} from "@/lib/filters/projects";

const row = (over: Partial<ProjectFilterRow> = {}): ProjectFilterRow => ({
  title: "AI-based channel estimation",
  summary: "deep learning for 5G",
  description: "",
  status: "ongoing",
  category: "national",
  axisId: "axis-1",
  startYear: 2024,
  memberIds: ["m1", "m2"],
  tags: ["ai", "5g"],
  ...over,
});

describe("matchesProjectFilters", () => {
  const empty = emptyProjectFilterState();

  it("passes when nothing is constrained", () => {
    expect(matchesProjectFilters(row(), empty)).toBe(true);
  });

  it("filters by status, funding category, axis, member and year", () => {
    expect(matchesProjectFilters(row(), { ...empty, status: "completed" })).toBe(false);
    expect(matchesProjectFilters(row(), { ...empty, funding: "bilateral" })).toBe(false);
    expect(matchesProjectFilters(row(), { ...empty, axis: "axis-2" })).toBe(false);
    expect(matchesProjectFilters(row(), { ...empty, member: "m2" })).toBe(true);
    expect(matchesProjectFilters(row(), { ...empty, member: "m9" })).toBe(false);
    expect(matchesProjectFilters(row(), { ...empty, year: "2024" })).toBe(true);
    expect(matchesProjectFilters(row(), { ...empty, year: "2020" })).toBe(false);
  });

  it("searches title, summary, description and tags", () => {
    expect(matchesProjectFilters(row(), { ...empty, search: "deep learning" })).toBe(true);
    expect(matchesProjectFilters(row(), { ...empty, search: "5g" })).toBe(true);
    expect(matchesProjectFilters(row(), { ...empty, search: "robotics" })).toBe(false);
  });

  it("seeds the status from a deep-link", () => {
    expect(emptyProjectFilterState({ status: "completed" }).status).toBe("completed");
  });
});
