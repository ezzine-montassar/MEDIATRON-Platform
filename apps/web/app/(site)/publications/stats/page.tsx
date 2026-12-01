import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { publicationsApi } from "@/lib/api";
import { toDisplayPublication } from "@/lib/adapters";
import { PublicationStatsCharts } from "@/components/publications/PublicationStatsCharts";

export const metadata: Metadata = {
  title: "Publication Statistics",
  description: "Publications per year and by type at MEDIATRON.",
};

export default async function PublicationStatsPage() {
  const [apiPublications, publicationCount] = await Promise.all([
    publicationsApi.list({ limit: 10000 }),
    publicationsApi.count(),
  ]);
  const publications = apiPublications.map(toDisplayPublication);

  return (
    <Section variant="paper">
      <Reveal>
        <Link
          href="/publications"
          className="focus-ring inline-block font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Publications
        </Link>
        <p className="mt-8 font-mono text-label uppercase tracking-wider text-muted-foreground">The Work</p>
        <h1 className="mt-2 font-display text-display-2 text-foreground">Publication Statistics</h1>
        <p className="mt-4 max-w-2xl text-body-lg text-muted-foreground">
          {publicationCount.confirmed.toLocaleString()} publications tracked across MEDIATRON&apos;s research output.
        </p>
      </Reveal>

      <div className="mt-12">
        <PublicationStatsCharts publications={publications} />
      </div>
    </Section>
  );
}
