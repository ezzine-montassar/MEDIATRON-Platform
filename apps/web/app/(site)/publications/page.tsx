import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { publicationsApi } from "@/lib/api";
import { toDisplayPublication } from "@/lib/adapters";
import { PublicationsListing } from "@/components/publications/PublicationsListing";

export const metadata: Metadata = {
  title: "Publications",
  description: "Journal articles, conference papers, book chapters, and theses from MEDIATRON researchers.",
};

export default async function PublicationsPage() {
  // Public listing only shows publications with at least one MEDIATRON
  // co-author — a purely external paper has no place on the lab's own site.
  const publications = (await publicationsApi.list({ limit: 10000 }))
    .map(toDisplayPublication)
    .filter((p) => p.authorEntries?.some((a) => a.isLabMember));

  return (
    <Section variant="paper">
      <Reveal>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">The Output</p>
        <h1 className="mt-4 font-display text-display-2 text-foreground">Publications</h1>
        <p className="mt-4 max-w-2xl text-body-lg text-muted-foreground">
          Peer-reviewed research from MEDIATRON, spanning journals, conferences, book chapters, and theses.
        </p>
      </Reveal>

      <div className="mt-12">
        <PublicationsListing publications={publications} />
      </div>
    </Section>
  );
}
