import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { projectsApi } from "@/lib/api";
import { toDisplayProject } from "@/lib/adapters";
import { getAxisById } from "@/lib/data/axes";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Reveal } from "@/components/motion/Reveal";
import { statusBadgeVariant, statusLabels, categoryLabels } from "@/components/projects/ProjectCard";
import { FileText } from "lucide-react";

const CARD = "rounded-2xl border border-border bg-card p-6 sm:p-7";
const LABEL = "font-mono text-label uppercase tracking-wider text-muted-foreground";
const SIDEBAR_LINK = "focus-ring text-body text-signal-700 underline-offset-4 hover:underline dark:text-signal-300";

const deliverableTypeLabels: Record<string, string> = {
  report: "Report",
  poster: "Poster",
  presentation: "Presentation",
  other: "Other",
};

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const apiProject = await projectsApi.getBySlug(params.slug);
  if (!apiProject) return {};
  return {
    title: apiProject.title,
    description: apiProject.summary ?? apiProject.description ?? undefined,
  };
}

export default async function ProjectDetailPage({ params }: { params: { slug: string } }) {
  const apiProject = await projectsApi.getBySlug(params.slug);
  if (!apiProject) notFound();
  const project = toDisplayProject(apiProject);

  const axis = getAxisById(project.axisId);
  const yearRange = project.endYear
    ? `${project.startYear ?? "—"} – ${project.endYear}`
    : `${project.startYear ?? "—"} – present`;

  return (
    <Section variant="paper">
      <Reveal>
        <Link
          href="/projects"
          className="focus-ring inline-block font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Projects
        </Link>
      </Reveal>

      {/* Two-column editorial layout: the write-up on the left, every structured
       * fact (status, lead, team, funding, deliverables…) collected into a
       * sticky rail on the right so the wide content area stays balanced. */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-3 lg:items-start lg:gap-12">
        <div className="min-w-0 lg:col-span-2">
          {project.image && (
            <Reveal>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={project.image}
                alt=""
                className="aspect-[21/9] w-full rounded-2xl border border-border object-cover"
              />
            </Reveal>
          )}

          <Reveal delay={0.05} className={project.image ? "mt-8" : undefined}>
            <h1 className="font-display text-display-2 text-foreground">{project.title}</h1>
            {project.summary && (
              <p className="mt-4 max-w-[70ch] text-body-lg text-muted-foreground">{project.summary}</p>
            )}
          </Reveal>

          {project.description && (
            <Reveal delay={0.1} className="mt-12 max-w-[72ch]">
              <h2 className="font-display text-heading-2 text-foreground">Overview</h2>
              <p className="mt-4 text-body text-muted-foreground">{project.description}</p>
            </Reveal>
          )}

          {project.publications && project.publications.length > 0 && (
            <Reveal delay={0.14} className="mt-12">
              <h2 className="font-display text-heading-2 text-foreground">Associated Publications</h2>
              <ul className="mt-4 space-y-3">
                {project.publications.map((pub) => (
                  <li key={pub.id} className="rounded-xl border border-border bg-card p-4">
                    {pub.slug ? (
                      <Link href={`/publications/${pub.slug}`} className={SIDEBAR_LINK}>
                        {pub.title}
                      </Link>
                    ) : (
                      <span className="text-body text-foreground">{pub.title}</span>
                    )}
                    <p className="mt-1 font-mono text-label uppercase tracking-wider text-muted-foreground">
                      {[pub.type.replace("_", " "), pub.year].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Reveal as="div" delay={0.05} className={CARD}>
            <div className="space-y-6">
              {project.status && (
                <div>
                  <p className={LABEL}>Status</p>
                  <div className="mt-2">
                    <Badge variant={statusBadgeVariant[project.status]}>{statusLabels[project.status]}</Badge>
                  </div>
                </div>
              )}

              {axis && (
                <div>
                  <p className={LABEL}>Research Axis</p>
                  <Link href={`/research#${axis.slug}`} className={`mt-1.5 inline-block ${SIDEBAR_LINK}`}>
                    {axis.shortTitle}
                  </Link>
                </div>
              )}

              <div>
                <p className={LABEL}>Years</p>
                <p className="mt-1.5 text-body text-card-foreground">{yearRange}</p>
              </div>

              {project.category && (
                <div>
                  <p className={LABEL}>Type</p>
                  <p className="mt-1.5 text-body text-card-foreground">
                    {categoryLabels[project.category] ?? project.category}
                  </p>
                </div>
              )}

              <div>
                <p className={LABEL}>Project Lead</p>
                {project.ownerSlug ? (
                  <Link href={`/members/${project.ownerSlug}`} className={`mt-1.5 inline-block ${SIDEBAR_LINK}`}>
                    {project.owner}
                  </Link>
                ) : (
                  <p className="mt-1.5 text-body text-card-foreground">{project.owner || "—"}</p>
                )}
              </div>
            </div>

            {project.members.length > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Team</p>
                <ul className="mt-3 space-y-1.5">
                  {project.members.map((member) => (
                    <li key={member.id}>
                      {member.slug ? (
                        <Link href={`/members/${member.slug}`} className={SIDEBAR_LINK}>
                          {member.name}
                        </Link>
                      ) : (
                        <span className="text-body text-muted-foreground">{member.name}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(project.funding || project.fundingProgram) && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Funding</p>
                <p className="mt-1.5 text-body text-card-foreground">
                  {[project.fundingProgram, project.funding].filter(Boolean).join(" — ")}
                </p>
              </div>
            )}

            {project.partners && project.partners.length > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Partners</p>
                <ul className="mt-3 space-y-1.5">
                  {project.partners.map((partner) => (
                    <li key={partner} className="text-body text-card-foreground">
                      {partner}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.deliverables && project.deliverables.length > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Deliverables</p>
                <ul className="mt-3 space-y-2.5">
                  {project.deliverables.map((deliverable) => (
                    <li key={deliverable.id}>
                      <a
                        href={deliverable.downloadUrl}
                        className={`flex items-center gap-2 ${SIDEBAR_LINK}`}
                      >
                        <FileText className="h-4 w-4 shrink-0" aria-hidden />
                        <span>{deliverable.title}</span>
                      </a>
                      <span className="mt-0.5 block pl-6 font-mono text-label uppercase tracking-wider text-muted-foreground">
                        {deliverableTypeLabels[deliverable.docType] ?? deliverable.docType}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.tags.length > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Tags</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {project.tags.map((tag) => (
                    <Badge key={tag} variant="cyan">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Reveal>
        </aside>
      </div>
    </Section>
  );
}
