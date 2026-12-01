import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "./Logo";
import { Container } from "./Container";
import { Button } from "./Button";
import { AskChatLink } from "./AskChatLink";
import { site, footerLinks } from "@/lib/data/site";

const footerLinkClass = "text-body-sm text-mist-300 transition-colors hover:text-primary";

export function Footer() {
  return (
    <footer className="relative z-50 border-t border-border bg-abyss-950 text-mist-50 noise-overlay">
      <Container size="narrow" className="py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo variant="light" />
            <p className="mt-4 max-w-sm text-body-sm text-mist-400">{site.description}</p>
            <a
              href={`mailto:${site.contactEmail}`}
              className="mt-6 inline-flex items-center gap-1.5 font-mono text-label uppercase tracking-wider text-signal-400 hover:text-signal-300"
            >
              {site.contactEmail}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <Button href="/contact" size="md" className="mt-6">
              Contact
            </Button>
          </div>

          <div>
            <h4 className="font-mono text-label uppercase tracking-widest text-mist-500">Explore</h4>
            <ul className="mt-4 space-y-3">
              {footerLinks.explore.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-body-sm text-mist-300 transition-colors hover:text-primary">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-label uppercase tracking-widest text-mist-500">MEDIATRON</h4>
            <ul className="mt-4 space-y-3">
              {footerLinks.lab.map((link) => (
                <li key={link.href}>
                  {link.href === "#ask-mediatron" ? (
                    <AskChatLink label={link.label} className={footerLinkClass} />
                  ) : (
                    <Link href={link.href} className={footerLinkClass}>
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-2 border-t border-mist-800/40 pt-6 font-mono text-[0.7rem] uppercase tracking-widest text-mist-500 md:flex-row md:items-center md:justify-between">
          <span>&copy; {new Date().getFullYear()} MEDIATRON / {site.affiliation}</span>
          <span>Researching connections that matter</span>
        </div>
      </Container>
    </footer>
  );
}
