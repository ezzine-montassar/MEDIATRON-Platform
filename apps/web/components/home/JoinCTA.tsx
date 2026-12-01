import { Section } from "@/components/ui/Section";
import { GradientMesh } from "@/components/ui/GradientMesh";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { AskMediatronButton } from "@/components/home/AskMediatronButton";
import { fadeUp } from "@/lib/motion";

export function JoinCTA() {
  return (
    <Section variant="navy" id="join" className="overflow-hidden text-center">
      <GradientMesh className="absolute inset-0" />
      <div className="relative mx-auto max-w-2xl">
        <Reveal variants={fadeUp}>
          <h2 className="font-display text-heading-1">Curious about our research?</h2>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.1}>
          <p className="mt-4 text-body-lg text-mist-300">
            Whether you are a prospective student, a collaborator, or simply curious about connected intelligence,
            there is a path in.
          </p>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.2}>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <MagneticButton>
              <Button href="/opportunities" size="lg">
                See open opportunities
              </Button>
            </MagneticButton>
            <AskMediatronButton />
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
