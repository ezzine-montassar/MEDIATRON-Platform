import Link from "next/link";
import { Handshake, Globe } from "lucide-react";
import type { PartnerInstitution } from "@/lib/data/types";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { socialPlatformMeta } from "@/lib/socialPlatforms";

export function PartnerInstitutions({ partners }: { partners: PartnerInstitution[] }) {
  if (partners.length === 0) return null;

  return (
    <div>
      <Reveal>
        <h2 className="font-display text-heading-2 text-foreground">Partner Institutions</h2>
        <p className="mt-3 max-w-2xl text-body text-muted-foreground">
          Institutions MEDIATRON collaborates with across its research and activities.
        </p>
      </Reveal>

      <StaggerList className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {partners.map((partner) => {
          const description = partner.partnershipDescription || partner.partnerDescription;
          const links = Object.entries(partner.socialLinks);

          return (
            <StaggerItem key={partner.id}>
              <div className="flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/50">
                <Link href={`/partners/${partner.id}`} className="focus-ring group flex flex-1 flex-col gap-4 rounded-lg">
                  <div className="flex h-14 items-center">
                    {partner.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={partner.logoUrl} alt={partner.name} className="h-full max-w-[70%] object-contain object-left" />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Handshake className="h-5 w-5" />
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-heading-3 text-card-foreground transition-colors group-hover:text-primary">
                      {partner.name}
                    </h3>
                    {description && <p className="mt-2 line-clamp-3 text-body-sm text-muted-foreground">{description}</p>}
                  </div>
                </Link>

                {(partner.websiteUrl || links.length > 0) && (
                  <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-border pt-4">
                    {partner.websiteUrl && (
                      <a
                        href={partner.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Website"
                        className="focus-ring flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <Globe className="h-4 w-4" />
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
                          title={label}
                          className="focus-ring flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Icon className="h-4 w-4" />
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </StaggerItem>
          );
        })}
      </StaggerList>
    </div>
  );
}
