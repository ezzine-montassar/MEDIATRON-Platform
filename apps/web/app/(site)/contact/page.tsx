import type { Metadata } from "next";
import Image from "next/image";
import { Section } from "@/components/ui/Section";
import { PageHero } from "@/components/ui/PageHero";
import { Reveal } from "@/components/motion/Reveal";
import { ContactForm } from "@/components/contact/ContactForm";
import { LabLocationMap } from "@/components/contact/LabLocationMap";
import { site } from "@/lib/data/site";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact information for ${site.fullName} at ${site.affiliation}.`,
};

const contactFields = [
  { label: "Official name", value: site.fullName },
  { label: "Institutional affiliation", value: site.affiliation },
  {
    label: "Physical address",
    value: `${site.address.street}, ${site.address.postalCode} ${site.address.city}, ${site.address.country}`,
  },
] as const;

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Get in touch"
        eyebrowVariant="cyan"
        title="Contact the laboratory"
        subhead="Reach the MEDIATRON team at SUP'COM in Tunis — for research questions, collaborations, student opportunities, or press."
        backdrop="particles"
      />

      <Section variant="paper">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div className="space-y-8">
            <Reveal>
              <ContactForm />
            </Reveal>
            <Reveal delay={0.1}>
              <LabLocationMap />
            </Reveal>
          </div>

          <Reveal delay={0.1} className="space-y-8">
            <dl className="divide-y divide-border rounded-2xl border border-border bg-card">
              {contactFields.map((field) => (
                <div key={field.label} className="px-6 py-5 sm:px-8">
                  <dt className="font-mono text-label uppercase tracking-widest text-muted-foreground">
                    {field.label}
                  </dt>
                  <dd className="mt-2 text-body text-foreground">{field.value}</dd>
                </div>
              ))}
              <div className="px-6 py-5 sm:px-8">
                <dt className="font-mono text-label uppercase tracking-widest text-muted-foreground">
                  General email
                </dt>
                <dd className="mt-2 text-body">
                  <a
                    href={`mailto:${site.contactEmail}`}
                    className="text-foreground transition-colors hover:text-signal-700 dark:hover:text-signal-300"
                  >
                    {site.contactEmail}
                  </a>
                </dd>
              </div>
            </dl>

            <figure className="overflow-hidden rounded-2xl border border-border">
              <div className="relative aspect-[16/10]">
                <Image
                  src="/images/SUPCOM.webp"
                  alt="The SUP'COM campus — Higher School of Communication of Tunis, where MEDIATRON is based"
                  fill
                  sizes="(min-width: 1024px) 45vw, 90vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="border-t border-border bg-card px-5 py-3 text-body-sm text-muted-foreground">
                MEDIATRON is hosted on the SUP&apos;COM campus, El Ghazala.
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </Section>
    </>
  );
}
