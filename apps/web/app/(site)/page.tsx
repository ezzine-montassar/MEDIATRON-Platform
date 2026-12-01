import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { ProgramOverview } from "@/components/home/ProgramOverview";
import { ResearchAxesBento } from "@/components/home/ResearchAxesBento";
import { StatsCounters } from "@/components/home/StatsCounters";
import { LatestPublications } from "@/components/home/LatestPublications";
import { LatestProjects } from "@/components/home/LatestProjects";
import { LatestOpportunities } from "@/components/home/LatestOpportunities";
import { NewsAnnouncements } from "@/components/home/NewsAnnouncements";
import { JoinCTA } from "@/components/home/JoinCTA";
import { NewsletterSignup } from "@/components/home/NewsletterSignup";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { SectionProgressDots } from "@/components/motion/SectionProgressDots";
import { site } from "@/lib/data/site";
import { projectsApi, membersApi, publicationsApi, opportunitiesApi, partnersApi } from "@/lib/api";
import { toDisplayProject, toDisplayPublication, toDisplayOpportunity, toDisplayMember } from "@/lib/adapters";

export const metadata: Metadata = {
  title: "Home",
  description: site.description,
};

const sectionIds = ["hero", "program", "axes", "stats", "publications", "projects", "opportunities", "events", "join", "newsletter"];

export default async function HomePage() {
  const previousYear = new Date().getFullYear() - 1;
  const [apiProjects, apiMembers, apiPublications, apiOpportunities, apiPartners, publicationCount, recentPublicationCount] =
    await Promise.all([
      projectsApi.list(),
      membersApi.list(),
      publicationsApi.list({ limit: 1000 }),
      opportunitiesApi.list(),
      partnersApi.list(),
      publicationsApi.count(),
      publicationsApi.count({ year: previousYear }),
    ]);
  const members = apiMembers.map(toDisplayMember);
  const projects = apiProjects.map(toDisplayProject);
  const publications = apiPublications.map(toDisplayPublication);
  const opportunities = apiOpportunities.map(toDisplayOpportunity);

  const activeMembersCount = members.filter((member) => member.status === "active").length;
  const phdStudentsCount = members.filter((member) => member.status === "active" && member.category === "phd_student").length;
  const ongoingProjectsCount = projects.filter((project) => project.status === "ongoing").length;
  const partnerInstitutionsCount = apiPartners.length;
  const recentPublicationsCount = recentPublicationCount.confirmed;

  return (
    <>
      <SectionProgressDots sectionIds={sectionIds} />
      <Hero />
      <ProgramOverview />
      <SectionDivider variant="line" />
      <ResearchAxesBento />
      <SectionDivider variant="line" />
      <StatsCounters
        activeMembersCount={activeMembersCount}
        phdStudentsCount={phdStudentsCount}
        ongoingProjectsCount={ongoingProjectsCount}
        partnerInstitutionsCount={partnerInstitutionsCount}
        recentPublicationsCount={recentPublicationsCount}
        recentPublicationsYear={previousYear}
        totalPublicationsCount={publicationCount.confirmed}
      />
      <SectionDivider variant="line" />
      <LatestPublications publications={publications} />
      <SectionDivider variant="line" />
      <LatestProjects projects={projects} />
      <SectionDivider variant="line" />
      <LatestOpportunities opportunities={opportunities} />
      <SectionDivider variant="line" />
      <NewsAnnouncements />
      <SectionDivider variant="line" />
      <JoinCTA />
      <SectionDivider variant="line" />
      <NewsletterSignup />
    </>
  );
}
