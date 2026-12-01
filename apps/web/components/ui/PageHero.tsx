import type { ReactNode } from "react";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { NetworkGraphic } from "@/components/ui/NetworkGraphic";
import { HeroNetworkGraph } from "@/components/ui/HeroNetworkGraph";
import { Reveal } from "@/components/motion/Reveal";
import { cn } from "@/lib/utils";

/**
 * Shared dark page header for the secondary pages (About / Research / Contact).
 * Eyebrow + title + subhead sit on the left; the rest of the band is filled so
 * it never reads as half-empty:
 *  - default — the static mesh-network illustration in the right column
 *  - `aside` — page-specific content in the right column
 *  - `backdrop="particles"` — the Home hero's animated particle field, full-bleed
 *    behind the text (with a readability scrim, exactly like the Home hero)
 */
export function PageHero({
  eyebrow,
  eyebrowVariant = "lime",
  title,
  subhead,
  aside,
  backdrop,
}: {
  eyebrow: string;
  eyebrowVariant?: "lime" | "cyan";
  title: string;
  subhead: string;
  aside?: ReactNode;
  backdrop?: "particles";
}) {
  const isParticles = backdrop === "particles";
  const hasCustomAside = aside !== undefined;

  const heading = (
    <div>
      <Reveal>
        <Badge variant={eyebrowVariant}>{eyebrow}</Badge>
      </Reveal>
      <Reveal delay={0.1}>
        <h1 className="mt-6 max-w-3xl font-display text-display-2">{title}</h1>
      </Reveal>
      <Reveal delay={0.2}>
        <p className="mt-6 max-w-2xl text-body-lg text-mist-300">{subhead}</p>
      </Reveal>
    </div>
  );

  return (
    <Section variant="navy" className={cn("pt-40", isParticles && "overflow-hidden")}>
      {isParticles && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 90% 95% at 62% 38%, #182238 0%, #0d1c2c 46%, #071323 84%)",
            }}
          />
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <HeroNetworkGraph />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[64%]"
            style={{
              background:
                "linear-gradient(90deg, rgba(7,19,35,0.9) 0%, rgba(7,19,35,0.78) 45%, rgba(7,19,35,0.25) 80%, rgba(7,19,35,0) 100%)",
            }}
          />
        </>
      )}

      {isParticles ? (
        <div className="relative z-10 max-w-2xl">{heading}</div>
      ) : (
        <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:items-center lg:gap-16">
          {heading}

          <Reveal
            delay={0.15}
            className={hasCustomAside ? "lg:pl-4" : "hidden text-mist-600 lg:block"}
          >
            {hasCustomAside ? aside : <NetworkGraphic className="ml-auto w-full max-w-2xl" />}
          </Reveal>
        </div>
      )}
    </Section>
  );
}
