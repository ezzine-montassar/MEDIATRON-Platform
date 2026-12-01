import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { SectionDivider } from "@/components/ui/SectionDivider";
import { PageHero } from "@/components/ui/PageHero";
import { HistoryTimeline } from "@/components/about/HistoryTimeline";
import { MissionStatement } from "@/components/about/MissionStatement";
import { ProgramDetails } from "@/components/about/ProgramDetails";
import { PartnerInstitutions } from "@/components/about/PartnerInstitutions";
import { ResearchAxesBento } from "@/components/home/ResearchAxesBento";
import { aboutHero, site } from "@/lib/data/site";
import { partnersApi } from "@/lib/api";
import { toDisplayPartner } from "@/lib/adapters";

export const metadata: Metadata = {
  title: "About",
  description: `About ${site.fullName} at ${site.affiliation}.`,
};

export default async function AboutPage() {
  const apiPartners = await partnersApi.list();
  const partners = apiPartners.map(toDisplayPartner);

  return (
    <>
      <PageHero eyebrow="About the lab" title={aboutHero.headline} subhead={aboutHero.subhead} />

      <Section variant="paper">
        <MissionStatement />
      </Section>

      <SectionDivider />

      <Section variant="mist">
        <HistoryTimeline />
      </Section>

      <SectionDivider />

      <Section variant="paper">
        <ProgramDetails />
      </Section>

      <SectionDivider />

      <ResearchAxesBento />

      <SectionDivider />

      <Section variant="paper" id="partners">
        <PartnerInstitutions partners={partners} />
      </Section>
    </>
  );
}
