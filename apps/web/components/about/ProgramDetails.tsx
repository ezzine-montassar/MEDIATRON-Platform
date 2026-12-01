import { Reveal } from "@/components/motion/Reveal";
import { Badge } from "@/components/ui/Badge";
import { GlossaryText } from "@/components/ui/GlossaryTerm";
import { CapabilityCards } from "@/components/ui/CapabilityCards";
import { fadeUp } from "@/lib/motion";
import { researchProgram, researchProgramHeadline } from "@/lib/data/site";

export function ProgramDetails() {
  return (
    <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
      <div className="max-w-3xl">
        <Reveal variants={fadeUp}>
          <Badge variant="cyan">Research Program</Badge>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.1}>
          <h2 className="mt-6 font-display text-heading-1">{researchProgramHeadline}</h2>
        </Reveal>
        <div className="mt-8 space-y-6 text-body-lg text-muted-foreground">
          {researchProgram.map((paragraph, index) => (
            <Reveal key={index} variants={fadeUp} delay={0.2 + index * 0.1}>
              <p>
                <GlossaryText text={paragraph} />
              </p>
            </Reveal>
          ))}
        </div>
      </div>

      <Reveal variants={fadeUp} delay={0.15} className="lg:pt-2">
        <p className="font-mono text-label uppercase tracking-widest text-muted-foreground">
          Recurring themes
        </p>
        <CapabilityCards className="mt-4" />
      </Reveal>
    </div>
  );
}
