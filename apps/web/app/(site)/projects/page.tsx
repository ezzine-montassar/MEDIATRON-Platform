import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { projectsApi } from "@/lib/api";
import { toDisplayProject } from "@/lib/adapters";
import { ProjectsListing } from "@/components/projects/ProjectsListing";

export const metadata: Metadata = {
  title: "Projects",
  description: "Ongoing, completed, and upcoming research projects at MEDIATRON.",
};

export default async function ProjectsPage() {
  const projects = (await projectsApi.list()).map(toDisplayProject);

  return (
    <Section variant="paper">
      <Reveal>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">The Work</p>
        <h1 className="mt-4 font-display text-display-2 text-foreground">Projects</h1>
        <p className="mt-4 max-w-2xl text-body-lg text-muted-foreground">
          Research projects spanning MEDIATRON&apos;s four axes — from funded national initiatives to internal
          exploratory work.
        </p>
      </Reveal>

      <div className="mt-12">
        <ProjectsListing projects={projects} />
      </div>
    </Section>
  );
}
