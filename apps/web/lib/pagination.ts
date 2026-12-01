/** Compact page sequence with ellipses: 1 … 4 5 [6] 7 8 … 20.
 * Extracted from PublicationsListing so the shared PagedListing pager and
 * every listing that uses it render page numbers the same way. */
export function pageSequence(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) out.push("…");
    out.push(p);
    prev = p;
  }
  return out;
}

/** Items shown per page on the redesigned Projects / Publications / News
 * listings and the Lab Head dashboard lists. */
export const LISTING_PAGE_SIZE = 15;
