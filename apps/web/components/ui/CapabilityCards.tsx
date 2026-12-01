import Link from "next/link";
import { Cpu, Layers, Split, Radio, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Compact grid of the recurring capability themes named across the research
 * program text — turns the empty gutter beside a prose block into scannable,
 * clickable entry points into the research pages.
 */

type Capability = { label: string; blurb: string; icon: LucideIcon; href: string };

const CAPABILITIES: Capability[] = [
  {
    label: "Edge Computing",
    blurb: "Intelligence at the network edge to cut latency and offload transport.",
    icon: Cpu,
    href: "/research#telecom-services-engineering",
  },
  {
    label: "Network Slicing",
    blurb: "One physical network partitioned into service-tuned virtual ones.",
    icon: Split,
    href: "/research#telecom-services-engineering",
  },
  {
    label: "NFV & Virtualization",
    blurb: "Dedicated hardware functions delivered as orchestrated software.",
    icon: Layers,
    href: "/research#telecom-services-engineering",
  },
  {
    label: "UAV & IoT",
    blurb: "5G/B5G/6G algorithms for drone and massive-device connectivity.",
    icon: Radio,
    href: "/research#radio-network-planning-and-optimization",
  },
];

export function CapabilityCards({ className, fill = false }: { className?: string; fill?: boolean }) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 sm:grid-cols-2",
        fill && "h-full gap-5 sm:grid-rows-2",
        className,
      )}
    >
      {CAPABILITIES.map(({ label, blurb, icon: Icon, href }) => (
        <Link
          key={label}
          href={href}
          className={cn(
            "focus-ring group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50",
            fill && "h-full justify-center p-6 sm:p-7",
          )}
        >
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-abyss-800 transition-colors group-hover:bg-primary/20 dark:text-primary">
            <Icon className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <span className="mt-4 font-display text-heading-3">{label}</span>
          <span className="mt-2 text-body-sm text-muted-foreground">{blurb}</span>
        </Link>
      ))}
    </div>
  );
}
