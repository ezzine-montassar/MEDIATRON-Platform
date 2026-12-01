// Shared filter primitives used by both the public site listings
// (components/*/…Listing.tsx) and the admin dashboard sections
// (components/admin/*). The per-resource modules in this folder are the
// single source of truth for *which* filters a resource has, their option
// lists, and the matching predicate — so a visitor and the lab head always
// see the same filters in the same order.

export interface FilterOption {
  value: string;
  label: string;
}

/** One `<select>` in a `<FilterBar>`. `group: "admin"` renders it after a
 * divider, past the filters visitors also get. */
export interface FilterBarSelect {
  id: string;
  /** Uppercase label shown above the control (also its aria-label). */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Text for the implicit `value="all"` option. */
  allLabel: string;
  options: FilterOption[];
  /** Omit the `all` option (for controls that always carry a value, e.g. sort). */
  hideAll?: boolean;
  group?: "primary" | "admin";
}

/** True when `state` differs from `baseline` (trimming strings) — drives the
 * "Reset" affordance. Each call site keeps its own baseline (its
 * `empty*FilterState`, including any deep-link seed) and compares to it. */
export function filtersDirty<T extends object>(state: T, baseline: T): boolean {
  return (Object.keys(baseline) as (keyof T)[]).some((key) => {
    const a = state[key];
    const b = baseline[key];
    if (typeof a === "string" && typeof b === "string") return a.trim() !== b.trim();
    return a !== b;
  });
}

export function distinctYearOptions(years: (number | null | undefined)[]): FilterOption[] {
  return Array.from(new Set(years.filter((y): y is number => y != null && !Number.isNaN(y))))
    .sort((a, b) => b - a)
    .map((y) => ({ value: String(y), label: String(y) }));
}
