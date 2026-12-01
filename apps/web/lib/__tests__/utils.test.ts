import { describe, expect, it } from "vitest";

import { cn, formatDate, slugify } from "@/lib/utils";

describe("slugify", () => {
  it("lower-cases, strips accents and collapses separators", () => {
    expect(slugify("Réseau  Télécom")).toBe("reseau-telecom");
    expect(slugify("5G & Edge Computing!")).toBe("5g-edge-computing");
  });

  it("trims leading and trailing separators", () => {
    expect(slugify("  --Hello--  ")).toBe("hello");
    expect(slugify("***")).toBe("");
  });
});

describe("formatDate", () => {
  it("renders an ISO date in long French form", () => {
    // day / month name / year, locale-specific but always contains these
    const out = formatDate("2026-03-09");
    expect(out).toMatch(/2026/);
    expect(out.toLowerCase()).toContain("mars");
  });
});

describe("cn", () => {
  it("merges tailwind classes, last wins on conflict", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", false && "hidden", "font-bold")).toBe("text-sm font-bold");
  });
});
