import { describe, expect, it } from "vitest";

import { LISTING_PAGE_SIZE, pageSequence } from "@/lib/pagination";

describe("pageSequence", () => {
  it("lists every page with no ellipsis when total <= 7", () => {
    expect(pageSequence(1, 1)).toEqual([1]);
    expect(pageSequence(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("brackets the current page and elides the gaps for large totals", () => {
    expect(pageSequence(6, 20)).toEqual([1, "…", 5, 6, 7, "…", 20]);
  });

  it("does not emit an ellipsis for a one-page gap", () => {
    // current=2 -> neighbours 1..3 touch the first page, so no leading "…"
    expect(pageSequence(2, 20)).toEqual([1, 2, 3, "…", 20]);
    expect(pageSequence(19, 20)).toEqual([1, "…", 18, 19, 20]);
  });

  it("clamps out-of-range neighbours", () => {
    expect(pageSequence(1, 20)).toEqual([1, 2, "…", 20]);
    expect(pageSequence(20, 20)).toEqual([1, "…", 19, 20]);
  });

  it("keeps a stable page size constant", () => {
    expect(LISTING_PAGE_SIZE).toBe(15);
  });
});
