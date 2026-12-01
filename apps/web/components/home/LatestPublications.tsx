import Link from "next/link";
import type { Publication } from "@/lib/data/types";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { typeLabels } from "@/components/publications/PublicationRow";

/**
 * Home preview — a tight "cover wall" of the 4 most recently added papers:
 * portrait cover tiles with the title/venue set over a dark scrim. Deliberately
 * unlike the other Home sections (spotlight, list, editorial panels) and unlike
 * the full /publications page (media-left/right rows). Just an appetiser — the
 * dedicated page carries the full, filterable list.
 */
export function LatestPublications({ publications }: { publications: Publication[] }) {
  const latest = [...publications]
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))
    .slice(0, 4);

  if (latest.length === 0) return null;

  return (
    <Section variant="paper" id="publications">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <Reveal>
          <h2 className="font-display text-heading-1">Latest publications</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <Button href="/publications" variant="outline">
            View all publications
          </Button>
        </Reveal>
      </div>

      <StaggerList className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">
        {latest.map((pub) => (
          <StaggerItem key={pub.id}>
            <Link
              href={`/publications/${pub.slug}`}
              className="focus-ring group relative block aspect-[3/4] overflow-hidden rounded-xl border border-border bg-muted transition-colors hover:border-primary/50"
            >
              {pub.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pub.coverImageUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-muted to-card">
                  <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                    {typeLabels[pub.type]}
                  </span>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-abyss-950 via-abyss-950/70 to-transparent p-4 pt-16">
                <Badge variant="neutral" className="border-white/20 bg-white/10 text-mist-100">
                  {typeLabels[pub.type]}
                </Badge>
                <h3 className="mt-2 line-clamp-3 font-display text-body-sm font-semibold leading-snug text-mist-50">
                  {pub.title}
                </h3>
                <p className="mt-1.5 line-clamp-1 font-mono text-label uppercase tracking-wider text-mist-400">
                  {[pub.venue, pub.year].filter(Boolean).join(" · ")}
                </p>
              </div>
            </Link>
          </StaggerItem>
        ))}
      </StaggerList>
    </Section>
  );
}
