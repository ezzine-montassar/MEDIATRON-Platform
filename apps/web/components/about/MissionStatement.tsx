import Image from "next/image";
import { Reveal } from "@/components/motion/Reveal";
import { Badge } from "@/components/ui/Badge";
import { GlossaryText } from "@/components/ui/GlossaryTerm";
import { fadeUp, scaleIn } from "@/lib/motion";
import { labHistory, labHistorySection, site } from "@/lib/data/site";

export function MissionStatement() {
  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-[1.4fr_1fr]">
      <div>
        <Reveal variants={fadeUp}>
          <Badge variant="cyan">{labHistorySection.eyebrow}</Badge>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.05}>
          <h2 className="mt-4 font-display text-heading-1">{labHistorySection.headline}</h2>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.1}>
          <p className="mt-6 text-body-lg text-muted-foreground">{labHistory}</p>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.2}>
          <p className="mt-4 text-body-lg text-muted-foreground">
            <GlossaryText text={site.description} />
          </p>
        </Reveal>
      </div>

      <div className="h-fit space-y-6">
        <Reveal variants={scaleIn} delay={0.1} className="relative h-48 overflow-hidden rounded-xl border border-border">
          <Image
            src="/images/about/collaboration.jpg"
            alt="Illustrative photo of researchers collaborating around a whiteboard"
            fill
            sizes="(min-width: 768px) 30vw, 90vw"
            className="object-cover"
          />
        </Reveal>
        <Reveal variants={fadeUp} delay={0.15} className="rounded-xl border border-border bg-card p-6">
          <p className="font-mono text-label uppercase tracking-widest text-muted-foreground">Affiliation</p>
          <p className="mt-2 font-display text-heading-3">{site.affiliation}</p>
          <p className="mt-6 font-mono text-label uppercase tracking-widest text-muted-foreground">Location</p>
          <p className="mt-2 text-body text-foreground">{site.location}</p>
        </Reveal>
      </div>
    </div>
  );
}
