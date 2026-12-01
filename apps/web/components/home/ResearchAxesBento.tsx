import Link from "next/link";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { TermBadge, GlossaryText } from "@/components/ui/GlossaryTerm";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { TiltCard } from "@/components/motion/TiltCard";
import { axes } from "@/lib/data/axes";
import type { ResearchAxis } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** One distinct colour per axis so the four cards read as a set while each
 * keeps its own identity. Keyed by axis id; class strings are literal so
 * Tailwind's JIT picks them up. */
type AxisAccent = { pill: string; bar: string; hover: string };

const AXIS_ACCENTS: Record<string, AxisAccent> = {
  "axis-mobility-qos": {
    pill: "bg-brand-400 text-abyss-900",
    bar: "bg-brand-400",
    hover: "hover:border-brand-400/60",
  },
  "axis-radio-planning": {
    pill: "bg-signal-400 text-abyss-900",
    bar: "bg-signal-400",
    hover: "hover:border-signal-400/60",
  },
  "axis-telecom-services": {
    pill: "bg-violet-500 text-white",
    bar: "bg-violet-500",
    hover: "hover:border-violet-500/60",
  },
  "axis-radio-interface": {
    pill: "bg-amber-400 text-abyss-900",
    bar: "bg-amber-400",
    hover: "hover:border-amber-400/60",
  },
};

const FALLBACK_ACCENT: AxisAccent = {
  pill: "bg-muted text-muted-foreground",
  bar: "bg-border",
  hover: "hover:border-primary/50",
};

export function ResearchAxesBento() {
  return (
    <Section variant="mist" id="axes">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <Reveal>
            <Badge variant="lime">Research Axes</Badge>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="mt-4 font-display text-heading-1">
              The major scientific themes that guide MEDIATRON&apos;s work
            </h2>
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <Button href="/research" variant="outline">
            See full research program
          </Button>
        </Reveal>
      </div>

      <StaggerList className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {axes.map((axis, index) => (
          <StaggerItem key={axis.id}>
            <AxisCard axis={axis} index={index} />
          </StaggerItem>
        ))}
      </StaggerList>
    </Section>
  );
}

function AxisCard({ axis, index }: { axis: ResearchAxis; index: number }) {
  const accent = AXIS_ACCENTS[axis.id] ?? FALLBACK_ACCENT;

  return (
    <TiltCard className="h-full">
      <Link href={`/research#${axis.slug}`} className="focus-ring block h-full">
        <div
          className={cn(
            "relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card p-6 transition-colors md:p-7",
            accent.hover,
          )}
        >
          <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1", accent.bar)} />

          <div className="flex items-center justify-between gap-3">
            <span
              className={cn(
                "inline-flex items-center rounded-full px-3 py-1 font-mono text-label uppercase tracking-wider",
                accent.pill,
              )}
            >
              {axis.shortTitle}
            </span>
            <span className="font-mono text-label text-muted-foreground">
              {String(index + 1).padStart(2, "0")}
            </span>
          </div>

          <h3 className="mt-5 font-display text-heading-3">{axis.title}</h3>

          <p className="mt-3 line-clamp-4 text-body-sm text-muted-foreground">
            <GlossaryText text={axis.description} />
          </p>

          <div className="mt-auto flex flex-wrap gap-2 pt-6">
            {axis.keywords.slice(0, 3).map((keyword) => (
              <TermBadge key={keyword} term={keyword} />
            ))}
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}
