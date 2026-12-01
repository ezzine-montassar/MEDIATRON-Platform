"use client";

import { useMemo, useState } from "react";
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from "lucide-react";
import type { Publication } from "@/lib/data/types";
import { FilterBar } from "@/components/ui/FilterBar";
import { PagedListing } from "@/components/ui/PagedListing";
import {
  buildPublicationFacets,
  buildPublicationSelects,
  emptyPublicationFilterState,
  isPublicationFilterDirty,
  matchesPublicationFilters,
  sortPublications,
  type PublicationFilterState,
} from "@/lib/filters/publications";
import { PublicationFeatureCard } from "./PublicationFeatureCard";

/** How many publications a member's profile shows before paging. */
const PER_PAGE = 7;

/**
 * The publications block on a member's public profile — the same feature
 * card, filter bar and search box as the main /publications listing, but
 * scoped to one member's papers and paged {@link PER_PAGE} at a time. The
 * "Lab member" facet is dropped (every row here is already this member's)
 * along with the CSV / PDF / Statistics actions that only belong on the full
 * listing.
 */
export function MemberPublicationsListing({ publications }: { publications: Publication[] }) {
  const baseline = useMemo(() => emptyPublicationFilterState(), []);
  const [state, setState] = useState<PublicationFilterState>(baseline);
  const patch = (next: Partial<PublicationFilterState>) => setState((prev) => ({ ...prev, ...next }));

  const facets = useMemo(() => buildPublicationFacets(publications), [publications]);

  const filtered = useMemo(
    () => sortPublications(publications.filter((pub) => matchesPublicationFilters(pub, state)), state),
    [publications, state],
  );

  const selects = buildPublicationSelects(state, patch, facets).filter((s) => s.id !== "member");

  return (
    <div className="mt-6">
      <FilterBar
        search={state.search}
        onSearchChange={(v) => patch({ search: v })}
        searchPlaceholder="Search by title, author, journal/conference, or DOI..."
        selects={selects}
        isDirty={isPublicationFilterDirty(state, baseline)}
        onReset={() => setState(baseline)}
        actions={
          <button
            type="button"
            onClick={() => patch({ sort: state.sort === "desc" ? "asc" : "desc" })}
            aria-label={
              state.sort === "desc"
                ? "Sorted newest first — click for oldest first"
                : "Sorted oldest first — click for newest first"
            }
            className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-body-sm text-foreground hover:border-primary/50"
          >
            {state.sort === "desc" ? (
              <ArrowDownWideNarrow className="h-4 w-4" />
            ) : (
              <ArrowUpWideNarrow className="h-4 w-4" />
            )}
            Year {state.sort === "desc" ? "(newest)" : "(oldest)"}
          </button>
        }
      />

      {filtered.length === 0 ? (
        <p className="mt-10 text-body text-muted-foreground">No publications match your search.</p>
      ) : (
        <div className="mt-8">
          <PagedListing
            items={filtered}
            pageSize={PER_PAGE}
            itemNoun="publications"
            ariaLabel="Publications pages"
            listClassName="mt-6 space-y-5"
            edgeArrows={false}
            getKey={(publication) => publication.id}
            renderItem={(publication) => <PublicationFeatureCard publication={publication} />}
          />
        </div>
      )}
    </div>
  );
}
