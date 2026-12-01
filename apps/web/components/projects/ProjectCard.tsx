import Link from "next/link";
import type { Project } from "@/lib/data/types";
import { Badge } from "@/components/ui/Badge";
import { TiltCard } from "@/components/motion/TiltCard";
import { getAxisById } from "@/lib/data/axes";

type KnownProjectStatus = NonNullable<Project["status"]>;

export const statusBadgeVariant: Record<KnownProjectStatus, "lime" | "cyan" | "neutral"> = {
  ongoing: "lime",
  upcoming: "cyan",
  completed: "neutral",
};

export const statusLabels: Record<KnownProjectStatus, string> = {
  ongoing: "Ongoing",
  upcoming: "Upcoming",
  completed: "Completed",
};

export const categoryLabels: Record<string, string> = {
  national: "National",
  bilateral: "Bilateral",
  multilateral: "Multilateral",
  international: "International",
};

export function ProjectCard({ project }: { project: Project }) {
  const axis = getAxisById(project.axisId);
  const duration = project.startYear ? `${project.startYear} – ${project.endYear ?? "present"}` : null;

  return (
    <TiltCard className="h-full">
      <Link
        href={`/projects/${project.slug}`}
        className="focus-ring flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/50"
      >
        <div className="flex items-center justify-between gap-3">
          {project.status && <Badge variant={statusBadgeVariant[project.status]}>{statusLabels[project.status]}</Badge>}
          <div className="flex items-center gap-2 text-right">
            {project.category && (
              <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                {categoryLabels[project.category] ?? project.category}
              </span>
            )}
            {axis && (
              <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                {axis.shortTitle}
              </span>
            )}
          </div>
        </div>

        <div>
          <h3 className="font-display text-heading-3 text-card-foreground">{project.title}</h3>
          {duration && (
            <p className="mt-1 font-mono text-label uppercase tracking-wider text-muted-foreground">{duration}</p>
          )}
          <p className="mt-2 text-body-sm text-muted-foreground">{project.summary}</p>
        </div>

        <p className="mt-auto font-mono text-label uppercase tracking-wider text-muted-foreground">
          {project.owner}
        </p>

        {project.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {project.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border px-2.5 py-1 text-body-sm text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </Link>
    </TiltCard>
  );
}
