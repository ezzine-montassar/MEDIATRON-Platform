import Link from "next/link";
import { ArrowRight, FolderKanban } from "lucide-react";
import type { Project } from "@/lib/data/types";
import { Badge } from "@/components/ui/Badge";
import { getAxisById } from "@/lib/data/axes";
import { statusBadgeVariant, statusLabels, categoryLabels } from "./ProjectCard";

/**
 * Public /projects listing card — the "image on top" layout (plan §9a): a
 * cover banner, then the project detail below it. Distinct from the
 * Publications (media left/right) and News (rotating gallery) cards.
 *
 * Each card is sized to one screenful: `100vh` minus the fixed header
 * (~77px on desktop) minus a 20px gutter top and bottom
 * (→ `calc(100vh-117px)`). The banner flexes to absorb whatever height
 * the detail block doesn't use, so the whole project stays visible
 * without scrolling.
 */
export function ProjectFeatureCard({ project }: { project: Project }) {
  const axis = getAxisById(project.axisId);
  const duration = project.startYear ? `${project.startYear} – ${project.endYear ?? "present"}` : null;

  return (
    <Link
      href={`/projects/${project.slug}`}
      className="focus-ring group flex h-[calc(100vh-117px)] flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/50"
    >
      <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-muted">
        {project.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.image}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-card to-signal-400/10">
            <FolderKanban className="h-16 w-16 text-primary/30 md:h-24 md:w-24" aria-hidden />
          </div>
        )}
        {project.status && (
          <div className="absolute left-4 top-4">
            <Badge variant={statusBadgeVariant[project.status]}>{statusLabels[project.status]}</Badge>
          </div>
        )}
      </div>

      <div className="shrink-0 p-6 md:p-8">
        <div className="flex flex-wrap items-center gap-2 font-mono text-label uppercase tracking-wider text-muted-foreground">
          {project.category && <span>{categoryLabels[project.category] ?? project.category}</span>}
          {axis && (
            <>
              <span aria-hidden>·</span>
              <span>{axis.shortTitle}</span>
            </>
          )}
          {duration && (
            <>
              <span aria-hidden>·</span>
              <span>{duration}</span>
            </>
          )}
        </div>

        <h3 className="mt-3 font-display text-heading-2 text-card-foreground">{project.title}</h3>

        {project.summary && (
          <p className="mt-3 line-clamp-3 max-w-3xl text-body text-muted-foreground">{project.summary}</p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          {project.owner && (
            <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
              {project.owner}
            </span>
          )}
          {project.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-border px-2.5 py-1 text-body-sm text-muted-foreground"
            >
              {tag}
            </span>
          ))}
          <span className="ml-auto inline-flex items-center gap-1.5 text-body-sm font-medium text-primary transition-transform group-hover:translate-x-0.5">
            View project <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
