"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarRange,
  GraduationCap,
  Info,
  Lock,
  Sparkles,
  Unlock,
  type LucideIcon,
} from "lucide-react";
import type { Opportunity, OpportunityType } from "@/lib/data/types";
import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { FilterBar } from "@/components/ui/FilterBar";
import {
  buildOpportunitySelects,
  emptyOpportunityFilterState,
  isOpportunityFilterDirty,
  matchesOpportunityFilters,
  type OpportunityFilterState,
} from "@/lib/filters/opportunities";
import { parseOpportunityDescription } from "@/lib/opportunityContent";
import { OpportunityApplyModal } from "./OpportunityApplyModal";
import { site } from "@/lib/data/site";
import { cn, formatDate } from "@/lib/utils";

const TYPE_LABELS: Record<OpportunityType, string> = {
  phd: "PhD position",
  postdoc: "Postdoc position",
  internship: "Internship",
  job: "Open position",
};

// Summer months, FR + EN — matched against the parsed "Période …" or the title
// so a June–September internship reads as "Summer internship" without needing a
// new opportunity_type in the DB.
const SUMMER_MONTHS_RE = /\b(mai|juin|juillet|ao[uû]t|septembre|may|june|july|august|september)\b/i;
const SUMMER_TITLE_RE = /(stage\s+d['’]?[ée]t[ée]|summer\s+internship|\b[ée]t[ée]\b|\bsummer\b)/i;

function resolveTypeLabel(opportunity: Opportunity, period: string | null): string {
  if (
    opportunity.type === "internship" &&
    ((period && SUMMER_MONTHS_RE.test(period)) || SUMMER_TITLE_RE.test(opportunity.title))
  ) {
    return "Summer internship";
  }
  return TYPE_LABELS[opportunity.type];
}

function MetaChip({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 font-mono text-label uppercase tracking-wider text-muted-foreground">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {children}
    </span>
  );
}

function OpportunityCard({ opportunity, onApply }: { opportunity: Opportunity; onApply: () => void }) {
  const isOpen = opportunity.status === "open";
  const { period, blocks, skills, note } = useMemo(
    () => parseOpportunityDescription(opportunity.description),
    [opportunity.description],
  );
  const typeLabel = resolveTypeLabel(opportunity, period);
  const isSummerInternship = typeLabel === "Summer internship";

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:border-signal-400/40 hover:shadow-lg">
      <div
        className={cn(
          "h-1.5 w-full",
          isOpen
            ? "bg-gradient-to-r from-primary via-signal-400 to-signal-600"
            : "bg-gradient-to-r from-mist-200 to-mist-300 dark:from-abyss-700 dark:to-abyss-600",
        )}
        aria-hidden
      />
      <div className="p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-label uppercase tracking-wider",
              isOpen
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-muted text-muted-foreground",
            )}
          >
            {isOpen ? <Unlock className="h-3 w-3" aria-hidden /> : <Lock className="h-3 w-3" aria-hidden />}
            {isOpen ? "Open — now recruiting" : "Closed"}
          </span>
          <MetaChip icon={GraduationCap}>{typeLabel}</MetaChip>
          {period && <MetaChip icon={CalendarRange}>{period}</MetaChip>}
          {opportunity.deadline && (
            <MetaChip icon={CalendarClock}>Apply by&nbsp;{formatDate(opportunity.deadline)}</MetaChip>
          )}
        </div>

        <h3
          className={cn(
            "mt-4 font-display text-heading-3",
            isOpen ? "text-card-foreground" : "text-foreground/75",
          )}
        >
          {opportunity.title}
        </h3>

        {blocks.length > 0 && (
          <div className="mt-4 space-y-4 text-body-sm leading-relaxed text-muted-foreground">
            {blocks.map((block, i) =>
              block.kind === "paragraph" ? (
                <p key={i}>{block.text}</p>
              ) : (
                <div key={i}>
                  <p className="font-medium text-foreground">{block.heading}</p>
                  <ul className="mt-2 space-y-1.5">
                    {block.items.map((item, j) => (
                      <li key={j} className="flex gap-2.5">
                        <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-signal-500" aria-hidden />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            )}
          </div>
        )}

        {skills.length > 0 && (
          <div className="mt-6">
            <p className="flex items-center gap-1.5 font-mono text-label uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-signal-500" aria-hidden />
              Compétences développées
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center rounded-full border border-signal-400/30 bg-signal-400/10 px-3 py-1 text-body-sm font-medium text-signal-800 dark:text-signal-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {note && (
          <div className="mt-6 flex gap-3 rounded-xl border border-border bg-muted/40 p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <p className="text-body-sm leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">NB — </span>
              {note}
            </p>
          </div>
        )}

        <div className="mt-7 border-t border-border pt-5">
          {isOpen ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Button size="md" onClick={onApply}>
                Apply for this position
              </Button>
              {isSummerInternship && (
                <span className="text-body-sm text-muted-foreground">
                  Open to students — spend your summer working on research at MEDIATRON.
                </span>
              )}
            </div>
          ) : (
            <p className="inline-flex items-center gap-2 text-body-sm font-medium text-muted-foreground">
              <Lock className="h-3.5 w-3.5" aria-hidden />
              Recruitment for this position is closed.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function OpportunitiesListing({ opportunities }: { opportunities: Opportunity[] }) {
  const baseline = useMemo<OpportunityFilterState>(() => emptyOpportunityFilterState(), []);
  const [state, setState] = useState<OpportunityFilterState>(baseline);
  const patch = (next: Partial<OpportunityFilterState>) => setState((prev) => ({ ...prev, ...next }));
  const [applyingTo, setApplyingTo] = useState<Opportunity | null>(null);

  const filtered = useMemo(
    () => opportunities.filter((opportunity) => matchesOpportunityFilters(opportunity, state)),
    [opportunities, state],
  );

  return (
    <Section variant="paper">
      <Reveal>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Join Us</p>
        <h1 className="mt-4 font-display text-display-2 text-foreground">Opportunities</h1>
        <p className="mt-4 max-w-2xl text-body-lg text-muted-foreground">
          Summer internships, PhD and postdoctoral positions, and research-engineering roles at MEDIATRON. Every
          listing below is an open position to join the lab and work alongside our team on active research. Apply
          directly on an open position, or reach out at{" "}
          <a
            href={`mailto:${site.contactEmail}`}
            className="focus-ring text-signal-700 underline-offset-4 hover:underline dark:text-signal-300"
          >
            {site.contactEmail}
          </a>
          .
        </p>
      </Reveal>

      <div className="mt-12">
        <FilterBar
          search={state.search}
          onSearchChange={(v) => patch({ search: v })}
          searchPlaceholder="Search by title..."
          selects={buildOpportunitySelects(state, patch)}
          isDirty={isOpportunityFilterDirty(state, baseline)}
          onReset={() => setState(baseline)}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="mt-16 text-body text-muted-foreground">No opportunities match your search.</p>
      ) : (
        <StaggerList className="mt-8 space-y-6">
          {filtered.map((opportunity) => (
            <StaggerItem key={opportunity.id}>
              <OpportunityCard opportunity={opportunity} onApply={() => setApplyingTo(opportunity)} />
            </StaggerItem>
          ))}
        </StaggerList>
      )}

      {applyingTo && <OpportunityApplyModal opportunity={applyingTo} onClose={() => setApplyingTo(null)} />}
    </Section>
  );
}
