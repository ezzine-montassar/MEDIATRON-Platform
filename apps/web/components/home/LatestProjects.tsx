import Link from "next/link";
import { FolderKanban } from "lucide-react";
import type { Project } from "@/lib/data/types";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { statusBadgeVariant, statusLabels } from "@/components/projects/ProjectCard";

/**
 * Home preview — an asymmetric "spotlight" of the 3 most relevant projects: one
 * large image-led feature beside two compact thumbnail rows. Distinct from the
 * uniform 3-up grid the other Home sections used to share, and from the full
 * /projects page's stacked 21:9 banners.
 */
function durationOf(project: Project): string | null {
  return project.startYear ? `${project.startYear} – ${project.endYear ?? "present"}` : null;
}

export function LatestProjects({ projects }: { projects: Project[] }) {
  const latest = [...projects]
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "ongoing" ? -1 : 1;
      return (b.startYear ?? 0) - (a.startYear ?? 0);
    })
    .slice(0, 3);

  if (latest.length === 0) return null;

  const [featured, ...rest] = latest;
  const featuredDuration = durationOf(featured);

  return (
    <Section variant="mist" id="projects">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <Reveal>
          <h2 className="font-display text-heading-1">Latest research projects</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <Button href="/projects" variant="outline">
            View all projects
          </Button>
        </Reveal>
      </div>

      <StaggerList className="mt-12 grid gap-6 md:grid-cols-2">
        <StaggerItem>
          <Link
            href={`/projects/${featured.slug}`}
            className="focus-ring group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/50"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
              {featured.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={featured.image}
                  alt=""
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-card to-signal-400/10">
                  <FolderKanban className="h-14 w-14 text-primary/30" aria-hidden />
                </div>
              )}
              {featured.status && (
                <div className="absolute left-4 top-4">
                  <Badge variant={statusBadgeVariant[featured.status]}>{statusLabels[featured.status]}</Badge>
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col p-6">
              <h3 className="font-display text-heading-2 text-card-foreground">{featured.title}</h3>
              {featured.summary && (
                <p className="mt-3 line-clamp-3 text-body-sm text-muted-foreground">{featured.summary}</p>
              )}
              <p className="mt-4 font-mono text-label uppercase tracking-wider text-muted-foreground">
                {[featured.owner, featuredDuration].filter(Boolean).join(" · ")}
              </p>
            </div>
          </Link>
        </StaggerItem>

        {rest.length > 0 && (
          <StaggerItem>
            <div className="flex h-full flex-col gap-6">
              {rest.map((project) => {
                const duration = durationOf(project);
                return (
                  <Link
                    key={project.id}
                    href={`/projects/${project.slug}`}
                    className="focus-ring group grid flex-1 grid-cols-2 overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/50"
                  >
                    <div className="relative min-h-[8.5rem] overflow-hidden bg-muted">
                      {project.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={project.image}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-card to-signal-400/10">
                          <FolderKanban className="h-8 w-8 text-primary/30" aria-hidden />
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col p-5">
                      {project.status && (
                        <Badge variant={statusBadgeVariant[project.status]} className="w-fit">
                          {statusLabels[project.status]}
                        </Badge>
                      )}
                      <h3 className="mt-2 line-clamp-2 font-display text-heading-3 text-card-foreground">
                        {project.title}
                      </h3>
                      {duration && (
                        <p className="mt-auto pt-2 font-mono text-label uppercase tracking-wider text-muted-foreground">
                          {duration}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </StaggerItem>
        )}
      </StaggerList>
    </Section>
  );
}
