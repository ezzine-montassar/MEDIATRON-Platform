import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { PageHero } from "@/components/ui/PageHero";
import { MethodologyScroller } from "@/components/research/MethodologyScroller";
import { axes } from "@/lib/data/axes";
import { projectsApi } from "@/lib/api";
import { toDisplayProject } from "@/lib/adapters";

export const metadata: Metadata = {
  title: "Research",
  description:
    "MEDIATRON's four research axes span mobility and QoS management, radio network planning, telecom services engineering, and radio interface optimization.",
};

export default async function ResearchPage() {
  const projects = (await projectsApi.list()).map(toDisplayProject);

  return (
    <>
      <PageHero
        eyebrow="Research Program"
        title={`${axes.length} research axes, one connected program`}
        subhead="From mobility management to radio interface optimization, MEDIATRON research spans the full stack of modern mobile networks."
      />

      <Section variant="paper">
        <MethodologyScroller projects={projects} />
      </Section>
    </>
  );
}
