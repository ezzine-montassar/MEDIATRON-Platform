"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import type { FilterBarSelect } from "@/lib/filters/types";
import { ACCENT_THEMES, type AccentColor } from "@/lib/adminTheme";
import { cn } from "@/lib/utils";

// One filter bar, two skins. `variant="site"` (public listings) uses theme
// tokens and is dark-mode aware; `variant="admin"` (dashboard sections) uses
// white fields with an accent focus ring. Either way the whole surface sits on
// ONE line — a search field that flexes to fill the row, then fixed-width
// dropdowns whose options unfold on hover / keyboard focus / click (no
// chevron), then Reset and any caller-supplied actions. It wraps only when the
// row genuinely can't fit.

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  selects?: FilterBarSelect[];
  /** Trailing cluster: sort toggle, export buttons, etc. */
  actions?: ReactNode;
  isDirty?: boolean;
  onReset?: () => void;
  variant?: "site" | "admin";
  /** Focus-ring accent for `variant="admin"`. */
  accent?: AccentColor;
  className?: string;
}

interface Skin {
  search: string;
  label: string;
  trigger: string;
  menu: string;
  optionBase: string;
  optionIdle: string;
  optionSelected: string;
  reset: string;
  searchIcon: string;
  divider: string;
}

const SITE: Skin = {
  search:
    "focus-ring w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-body-sm text-foreground shadow-sm placeholder:text-muted-foreground",
  label: "mb-1.5 font-mono text-label uppercase tracking-wider text-muted-foreground",
  trigger:
    "focus-ring flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-body-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/50",
  menu:
    "absolute left-0 top-full z-30 mt-2 max-h-72 w-full min-w-[14rem] origin-top overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-lg transition-all duration-150",
  optionBase: "flex w-full items-center rounded-lg px-3 py-2 text-left text-body-sm transition-colors",
  optionIdle: "text-muted-foreground hover:bg-muted hover:text-foreground",
  optionSelected: "bg-primary/10 font-semibold text-foreground",
  reset:
    "focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-body-sm text-muted-foreground transition-colors hover:text-foreground",
  searchIcon: "text-muted-foreground",
  divider: "bg-border",
};

function adminSkin(accent: AccentColor): Skin {
  const ring = ACCENT_THEMES[accent].ring;
  return {
    search: cn(
      "w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 transition focus:border-transparent focus:outline-none focus:ring-2",
      ring,
    ),
    label: "mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500",
    trigger: cn(
      "flex w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 shadow-sm transition hover:border-gray-300 focus:border-transparent focus:outline-none focus:ring-2",
      ring,
    ),
    menu:
      "absolute left-0 top-full z-30 mt-2 max-h-72 w-full min-w-[13rem] origin-top overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg transition-all duration-150",
    optionBase: "flex w-full items-center rounded-lg px-3 py-2 text-left text-sm transition-colors",
    optionIdle: "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
    optionSelected: cn("font-semibold", ACCENT_THEMES[accent].soft),
    reset:
      "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-gray-500 transition hover:text-gray-800",
    searchIcon: "text-gray-400",
    divider: "bg-gray-200",
  };
}

/** Chevron-less filter dropdown: the current value sits in a plain field and
 * the option list unfolds on hover, on keyboard focus, or on click (touch). */
function RevealSelect({ filter, skin }: { filter: FilterBarSelect; skin: Skin }) {
  const [open, setOpen] = useState(false);
  const options = useMemo(
    () => [
      ...(filter.hideAll ? [] : [{ value: "all", label: filter.allLabel }]),
      ...filter.options,
    ],
    [filter.hideAll, filter.allLabel, filter.options],
  );
  const current = options.find((o) => o.value === filter.value) ?? options[0];

  return (
    <div
      className="group relative flex w-full min-w-0 flex-col sm:w-56"
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <span className={skin.label}>{filter.label}</span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={filter.label}
        className={skin.trigger}
      >
        <span className="truncate">{current?.label}</span>
      </button>
      <div
        role="listbox"
        className={cn(
          skin.menu,
          open
            ? "visible translate-y-0 opacity-100"
            : "pointer-events-none invisible -translate-y-1 opacity-0 group-hover:visible group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100",
        )}
      >
        {options.map((opt) => {
          const selected = opt.value === filter.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => {
                filter.onChange(opt.value);
                setOpen(false);
              }}
              className={cn(skin.optionBase, selected ? skin.optionSelected : skin.optionIdle)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder,
  selects = [],
  actions,
  isDirty = false,
  onReset,
  variant = "site",
  accent = "cyan",
  className,
}: FilterBarProps) {
  const skin = variant === "admin" ? adminSkin(accent) : SITE;
  // Drop any select whose only choice would be "All …" — a facet with no
  // values in the data (e.g. Classification when no publication is ranked yet)
  // can never narrow the list, so showing it is just noise. `hideAll` selects
  // (sort etc.) always show.
  const visibleSelects = selects.filter((f) => f.hideAll || f.options.length > 0);
  const firstAdminIdx = visibleSelects.findIndex((f) => f.group === "admin");
  const showReset = isDirty && Boolean(onReset);

  return (
    <div className={cn("flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end", className)}>
      {/* Search flexes to fill whatever the fixed-width dropdowns leave, so the
          row always spans the full width. */}
      <div className="relative w-full lg:min-w-[16rem] lg:flex-1">
        <Search
          aria-hidden
          className={cn(
            "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2",
            skin.searchIcon,
          )}
        />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className={skin.search}
        />
      </div>

      {visibleSelects.map((filter, i) => (
        <Fragment key={filter.id}>
          {i === firstAdminIdx && firstAdminIdx > 0 && (
            <div
              aria-hidden
              className={cn("hidden self-stretch sm:block sm:w-px", skin.divider)}
            />
          )}
          <RevealSelect filter={filter} skin={skin} />
        </Fragment>
      ))}

      {showReset && (
        <button type="button" onClick={onReset} className={cn(skin.reset, "lg:mb-0.5")}>
          <X className="h-4 w-4" /> Reset
        </button>
      )}
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:mb-0.5">{actions}</div>
      )}
    </div>
  );
}
