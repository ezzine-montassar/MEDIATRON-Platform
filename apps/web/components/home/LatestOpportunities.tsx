import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Opportunity, OpportunityType } from "@/lib/data/types";
import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { cn, formatDate } from "@/lib/utils";

const TYPE_LABELS: Record<OpportunityType, string> = {
  phd: "PhD",
  postdoc: "Postdoc",
  internship: "Internship",
  job: "Job",
};

/**
 * Home preview — a flat, imageless index of the 3 latest openings.
 * Opportunities carry no artwork, so this section leans the other way from the
 * image-led blocks around it: a quiet divided list, quick to scan, one tap to
 * /opportunities.
 */
export function LatestOpportunities({ opportunities }: { opportunities: Opportunity[] }) {
  const latest = [...opportunities]
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "open" ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .slice(0, 3);

  if (latest.length === 0) return null;

  return (
    <Section variant="paper" id="opportunities">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <Reveal>
          <h2 className="font-display text-heading-1">Opportunities</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <Button href="/opportunities" variant="outline">
            View all opportunities
          </Button>
        </Reveal>
      </div>

      <StaggerList className="mt-12 overflow-hidden rounded-2xl border border-border bg-card">
        {latest.map((opportunity) => (
          <StaggerItem key={opportunity.id} className="border-b border-border last:border-b-0">
            <Link
              href="/opportunities"
              className="focus-ring group flex flex-col gap-3 p-6 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    opportunity.status === "open" ? "bg-primary" : "bg-muted-foreground/40",
                  )}
                  aria-hidden
                />
                <span className="w-20 shrink-0 font-mono text-label uppercase tracking-wider text-muted-foreground">
                  {TYPE_LABELS[opportunity.type]}
                </span>
                <h3 className="truncate font-display text-heading-3 text-card-foreground">{opportunity.title}</h3>
              </div>
              <div className="flex shrink-0 items-center gap-3 pl-8 sm:pl-0">
                {opportunity.deadline && (
                  <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                    Apply by {formatDate(opportunity.deadline)}
                  </span>
                )}
                <ArrowRight
                  className="h-4 w-4 text-primary transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </div>
            </Link>
          </StaggerItem>
        ))}
      </StaggerList>
    </Section>
  );
}
