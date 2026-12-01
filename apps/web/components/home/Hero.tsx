import { ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { GradientMesh } from "@/components/ui/GradientMesh";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { fadeUp } from "@/lib/motion";
import { site } from "@/lib/data/site";
import { HeroNetworkGraph } from "@/components/ui/HeroNetworkGraph";

export function Hero() {
  return (
    <section
      id="hero"
      className="noise-overlay relative flex min-h-screen items-center overflow-hidden bg-abyss-950 pb-20 pt-28 text-mist-50 md:pb-24 md:pt-28"
    >
      {/* Full-bleed atmosphere, not boxed to the content width: a center-lit
          radial glow spans the whole section and fades out to the page's own
          navy before reaching any edge (so there's no seam with the rest of
          the page), with the particle network layered on top of it — the
          glow must stay *behind* the canvas or its opaque color stops paint
          over the particles and hide them entirely. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(ellipse 90% 78% at 50% 45%, #182238 0%, #0d1c2c 42%, #071323 80%)",
        }}
      />
      <GradientMesh className="absolute inset-0" />
      <div className="absolute inset-0">
        <HeroNetworkGraph />
      </div>

      {/* Readability scrim: darkens just the zone behind the text column so
          it reads cleanly against the particle network, fading out toward
          the right where the network is free to stay fully vivid. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[62%]"
        style={{
          background:
            "linear-gradient(90deg, rgba(7,19,35,0.85) 0%, rgba(7,19,35,0.72) 45%, rgba(7,19,35,0.25) 80%, rgba(7,19,35,0) 100%)",
        }}
      />

      <Container size="narrow" className="relative z-10 grid gap-20 md:grid-cols-2 md:items-center">
        <div>
          <Reveal variants={fadeUp} delay={0}>
            <span className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 font-mono text-sm uppercase tracking-wider text-primary-foreground">
              Research Laboratory
            </span>
          </Reveal>
          <Reveal variants={fadeUp} delay={0.1}>
            <h1 className="mt-8 font-display text-[clamp(3.25rem,7.5vw,7rem)] leading-[0.98] tracking-tight">
              Welcome to MEDIATRON
            </h1>
          </Reveal>
          <Reveal variants={fadeUp} delay={0.2}>
            <p className="mt-8 max-w-2xl text-[1.25rem] leading-relaxed text-mist-300 md:text-[1.375rem]">
              {site.description}
            </p>
          </Reveal>
          <Reveal variants={fadeUp} delay={0.3}>
            <div className="mt-12 flex flex-wrap items-center gap-5">
              <MagneticButton>
                <Button href="/research" size="lg" className="h-16 px-9 text-lg">
                  Explore our research
                </Button>
              </MagneticButton>
              <Button
                href="/about"
                variant="outline"
                size="lg"
                className="h-16 border-mist-50/25 px-9 text-lg text-mist-50 hover:bg-mist-50/10"
              >
                About the lab
              </Button>
            </div>
          </Reveal>
        </div>
      </Container>

      <div className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center md:bottom-12">
        <ChevronDown className="h-7 w-7 animate-scroll-cue text-mist-400" aria-hidden />
      </div>
    </section>
  );
}
