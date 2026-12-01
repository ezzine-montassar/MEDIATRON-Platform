"use client";

import { useMemo, useState } from "react";
import type { NewsItem } from "@/lib/data/types";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { FilterBar } from "@/components/ui/FilterBar";
import { PagedListing } from "@/components/ui/PagedListing";
import {
  buildNewsFacets,
  buildNewsSelects,
  emptyNewsFilterState,
  isNewsFilterDirty,
  matchesNewsFilters,
  type NewsFilterState,
} from "@/lib/filters/news";
import { NewsFeatureCard } from "./NewsFeatureCard";

export function NewsListing({ news }: { news: NewsItem[] }) {
  const baseline = useMemo<NewsFilterState>(() => emptyNewsFilterState(), []);
  const [state, setState] = useState<NewsFilterState>(baseline);
  const patch = (next: Partial<NewsFilterState>) => setState((prev) => ({ ...prev, ...next }));

  const facets = useMemo(() => buildNewsFacets(news), [news]);

  const filtered = useMemo(
    () => news.filter((item) => matchesNewsFilters(item, state)),
    [news, state],
  );

  return (
    <Section variant="paper">
      <Reveal>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Updates</p>
        <h1 className="mt-4 font-display text-display-2 text-foreground">News &amp; Events</h1>
        <p className="mt-4 max-w-2xl text-body-lg text-muted-foreground">
          Announcements from MEDIATRON — seminars, defenses, conferences, awards, open positions, and more.
        </p>
      </Reveal>

      <div className="mt-12">
        <FilterBar
          search={state.search}
          onSearchChange={(v) => patch({ search: v })}
          searchPlaceholder="Search by title or content..."
          selects={buildNewsSelects(state, patch, facets)}
          isDirty={isNewsFilterDirty(state, baseline)}
          onReset={() => setState(baseline)}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="mt-16 text-body text-muted-foreground">No news match your search.</p>
      ) : (
        <div className="mt-8">
          <PagedListing
            items={filtered}
            itemNoun="news items"
            ariaLabel="News pages"
            getKey={(item) => item.id}
            renderItem={(item, index) => <NewsFeatureCard item={item} index={index} />}
          />
        </div>
      )}
    </Section>
  );
}
