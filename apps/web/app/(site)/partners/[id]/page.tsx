import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Globe, Handshake } from "lucide-react";
import { partnersApi } from "@/lib/api";
import { toDisplayPartner } from "@/lib/adapters";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Reveal } from "@/components/motion/Reveal";
import { socialPlatformMeta } from "@/lib/socialPlatforms";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const apiPartner = await partnersApi.get(params.id);
  if (!apiPartner) return {};
  return {
    title: apiPartner.name,
    description: apiPartner.partnership_description ?? apiPartner.partner_description ?? undefined,
  };
}

export default async function PartnerDetailPage({ params }: { params: { id: string } }) {
  const apiPartner = await partnersApi.get(params.id);
  if (!apiPartner) notFound();
  const partner = toDisplayPartner(apiPartner);
  const links = Object.entries(partner.socialLinks);

  return (
    <Section variant="paper">
      <Reveal>
        <Link
          href="/about#partners"
          className="focus-ring inline-block font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Partner Institutions
        </Link>
      </Reveal>

      <Reveal delay={0.05} className="mt-8 flex flex-col gap-8 sm:flex-row sm:items-center">
        <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-border bg-card p-4">
          {partner.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={partner.logoUrl} alt={partner.name} className="h-full w-full object-contain" />
          ) : (
            <Handshake className="h-10 w-10 text-muted-foreground" />
          )}
        </div>
        <div>
          <Badge variant="cyan">Partner Institution</Badge>
          <h1 className="mt-4 font-display text-display-2 text-foreground">{partner.name}</h1>
        </div>
      </Reveal>

      {partner.partnershipDescription && (
        <Reveal delay={0.1} className="mt-12 max-w-3xl">
          <h2 className="font-display text-heading-2 text-foreground">Partnership with MEDIATRON</h2>
          <p className="mt-4 text-body-lg text-muted-foreground">{partner.partnershipDescription}</p>
        </Reveal>
      )}

      {partner.partnerDescription && (
        <Reveal delay={0.15} className="mt-12 max-w-3xl">
          <h2 className="font-display text-heading-2 text-foreground">About {partner.name}</h2>
          <p className="mt-4 text-body text-muted-foreground">{partner.partnerDescription}</p>
        </Reveal>
      )}

      {(partner.websiteUrl || links.length > 0) && (
        <Reveal delay={0.2} className="mt-12">
          <h2 className="font-display text-heading-3 text-foreground">Connect</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {partner.websiteUrl && (
              <a
                href={partner.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-ring inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-body-sm text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <Globe className="h-4 w-4" />
                Website
              </a>
            )}
            {links.map(([platform, url]) => {
              const { icon: Icon, label } = socialPlatformMeta(platform);
              return (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-body-sm text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </a>
              );
            })}
          </div>
        </Reveal>
      )}
    </Section>
  );
}
