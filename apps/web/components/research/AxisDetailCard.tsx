import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { TermBadge, GlossaryText } from "@/components/ui/GlossaryTerm";
import { Reveal } from "@/components/motion/Reveal";
import { getPublicationsByAxis } from "@/lib/data/publications";
import type { Project, ResearchAxis } from "@/lib/data/types";

export function AxisDetailCard({ axis, projects }: { axis: ResearchAxis; projects: Project[] }) {
  const relatedPublications = getPublicationsByAxis(axis.id).slice(0, 3);
  const relatedProjects = projects.slice(0, 3);

  return (
    <div id={axis.slug} className="scroll-mt-28 border-b border-border py-16 first:pt-0 last:border-b-0">
      <Reveal>
        <Badge variant={axis.accent}>Research Axis</Badge>
      </Reveal>
      <Reveal delay={0.1}>
        <h2 className="mt-4 font-display text-heading-1">{axis.title}</h2>
      </Reveal>
      <Reveal delay={0.15}>
        <p className="mt-4 max-w-3xl text-body-lg text-muted-foreground">
          <GlossaryText text={axis.description} />
        </p>
      </Reveal>
      <Reveal delay={0.2}>
        <div className="mt-6 flex flex-wrap gap-2">
          {axis.keywords.map((keyword) => (
            <TermBadge key={keyword} term={keyword} />
          ))}
        </div>
      </Reveal>

      <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2">
        {relatedPublications.length > 0 && (
          <Reveal delay={0.25}>
            <h3 className="font-mono text-label uppercase tracking-widest text-muted-foreground">
              Related Publications
            </h3>
            <ul className="mt-4 space-y-3">
              {relatedPublications.map((pub) => (
                <li key={pub.id}>
                  <Link
                    href={`/publications/${pub.slug}`}
                    className="focus-ring text-body-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-signal-700 hover:decoration-signal-400 dark:hover:text-signal-300"
                  >
                    {pub.title}
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
        {relatedProjects.length > 0 && (
          <Reveal delay={0.3}>
            <h3 className="font-mono text-label uppercase tracking-widest text-muted-foreground">
              Related Projects
            </h3>
            <ul className="mt-4 space-y-3">
              {relatedProjects.map((project) => (
                <li key={project.id}>
                  <Link
                    href={`/projects/${project.slug}`}
                    className="focus-ring text-body-sm text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-signal-700 hover:decoration-signal-400 dark:hover:text-signal-300"
                  >
                    {project.title}
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>
    </div>
  );
}
