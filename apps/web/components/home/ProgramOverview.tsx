import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { GlossaryText } from "@/components/ui/GlossaryTerm";
import { CapabilityCards } from "@/components/ui/CapabilityCards";
import { Reveal } from "@/components/motion/Reveal";
import { fadeUp, scaleIn } from "@/lib/motion";
import { researchProgram, researchProgramHeadline } from "@/lib/data/site";

export function ProgramOverview() {
  return (
    <Section variant="paper" id="program">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2 lg:items-stretch">
        <div className="max-w-3xl">
          <Reveal variants={fadeUp}>
            <Badge variant="cyan">About Mediatron</Badge>
          </Reveal>
          <Reveal variants={fadeUp} delay={0.1}>
            <h2 className="mt-6 font-display text-heading-1">{researchProgramHeadline}</h2>
          </Reveal>
          <div className="mt-6 space-y-5 text-body-lg text-muted-foreground">
            {researchProgram.map((paragraph, index) => (
              <Reveal key={index} variants={fadeUp} delay={0.2 + index * 0.1}>
                <p>
                  <GlossaryText text={paragraph} />
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        <Reveal variants={scaleIn} delay={0.2} className="flex flex-col lg:pt-2">
          <p className="font-mono text-label uppercase tracking-widest text-muted-foreground">
            Recurring themes
          </p>
          <CapabilityCards fill className="mt-4 flex-1" />
        </Reveal>
      </div>
    </Section>
  );
}
