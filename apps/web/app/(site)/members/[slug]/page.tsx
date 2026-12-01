import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  FolderKanban,
  Mail,
  ScrollText,
  UserRound,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { FaGoogleScholar, FaLinkedin, FaOrcid } from "react-icons/fa6";
import { SiScopus } from "react-icons/si";
import type { IconType } from "react-icons";
import { getAxisById } from "@/lib/data/axes";
import { membersApi, publicationsApi, projectsApi, newsApi } from "@/lib/api";
import { toDisplayMember, toDisplayPublication, toDisplayProject, toDisplayNews } from "@/lib/adapters";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Reveal } from "@/components/motion/Reveal";
import { InitialsAvatar } from "@/components/members/InitialsAvatar";
import { categoryLabels } from "@/components/members/MemberCard";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { NewsCard } from "@/components/news/NewsCard";
import { MemberPublicationsListing } from "@/components/publications/MemberPublicationsListing";
import { socialPlatformMeta } from "@/lib/socialPlatforms";
import { cn } from "@/lib/utils";

// Categories that used to be the separate Events resource — the member
// profile's "Events" section is these News items the member is linked to.
const EVENT_LIKE_CATEGORIES = new Set(["phd_defense", "seminar", "conference"]);

// Rendered dynamically (not generateStaticParams'd) — the roster changes
// through the admin/lab_head approval workflow, so build-time snapshots
// would go stale.

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const apiMember = await membersApi.getBySlug(params.slug);
  if (!apiMember) return {};
  const member = toDisplayMember(apiMember);
  return {
    title: member.name,
    description: member.bio || undefined,
  };
}

const socialIcons: Record<string, LucideIcon | IconType> = {
  email: Mail,
  scholar: FaGoogleScholar,
  linkedin: FaLinkedin,
  orcid: FaOrcid,
  scopus: SiScopus,
};

const socialStyles: Record<string, string> = {
  email: "bg-primary text-primary-foreground hover:opacity-90",
  scholar: "bg-signal-400 text-abyss-900 hover:opacity-90",
  linkedin: "bg-abyss-800 text-mist-50 hover:opacity-90 dark:bg-mist-50 dark:text-abyss-900",
  orcid: "bg-muted text-foreground border border-border hover:border-primary/50",
  scopus: "bg-signal-600 text-mist-50 hover:opacity-90",
};

export default async function MemberDetailPage({ params }: { params: { slug: string } }) {
  const apiMember = await membersApi.getBySlug(params.slug);
  if (!apiMember) notFound();
  const member = toDisplayMember(apiMember);
  const categoryLabel = member.category ? categoryLabels[member.category] : "—";

  const axes = member.axisIds.map((id) => getAxisById(id)).filter((axis): axis is NonNullable<typeof axis> => Boolean(axis));

  const relatedPublications = (await publicationsApi.list({ memberId: apiMember.id, limit: 10000 }))
    .map(toDisplayPublication)
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

  const ownedProjects = (await projectsApi.list())
    .map(toDisplayProject)
    .filter((project) => project.ownerSlug === member.slug)
    .sort((a, b) => (b.startYear ?? 0) - (a.startYear ?? 0));

  const memberEvents = (await newsApi.list())
    .map(toDisplayNews)
    .filter((item) => EVENT_LIKE_CATEGORIES.has(item.category) && item.members.some((m) => m.slug === member.slug))
    .sort((a, b) => b.date.localeCompare(a.date));

  const socialLinks = [
    member.email ? { kind: "email", label: member.email, href: `mailto:${member.email}` } : null,
    member.googleScholar ? { kind: "scholar", label: "Google Scholar", href: member.googleScholar } : null,
    member.linkedin ? { kind: "linkedin", label: "LinkedIn", href: member.linkedin } : null,
    member.orcid ? { kind: "orcid", label: "ORCID", href: member.orcid } : null,
    member.scopusAuthorId
      ? {
          kind: "scopus",
          label: member.scopusDocumentCount ? `Scopus · ${member.scopusDocumentCount} docs` : "Scopus",
          href: `https://www.scopus.com/authid/detail.uri?authorId=${member.scopusAuthorId}`,
        }
      : null,
    // Everything the member picked from the "add a platform" list on their
    // own profile editor — facebook, instagram, a personal website, ...
    ...Object.entries(member.socialLinks ?? {}).map(([kind, href]) => ({
      kind,
      label: socialPlatformMeta(kind).label,
      href,
    })),
  ].filter((link): link is { kind: string; label: string; href: string } => Boolean(link));

  const isPhdStudent = member.category === "phd_student";

  const sectionLinks = [
    { id: "overview", label: "Profile", icon: UserRound, show: true },
    { id: "thesis", label: "Thesis", icon: ScrollText, show: isPhdStudent && Boolean(member.thesisTitle) },
    { id: "projects", label: "Projects", icon: FolderKanban, show: ownedProjects.length > 0 },
    { id: "publications", label: "Publications", icon: BookOpen, show: true },
    { id: "events", label: "Events", icon: CalendarDays, show: memberEvents.length > 0 },
  ].filter((link) => link.show);

  // Icon pills styled after the admin dashboard rail: no container background,
  // each pill filled with the brand lime (same green as the logo mark), and
  // it expands on hover to reveal the section label without shifting siblings
  // — the slot below stays a fixed 48px while the link inside is absolutely
  // positioned so it can grow past it.
  const sectionIcons = sectionLinks.map((link) => {
    const Icon = link.icon;
    return (
      <div key={link.id} className="relative h-12 w-12 shrink-0">
        <a
          href={`#${link.id}`}
          title={link.label}
          aria-label={link.label}
          className="focus-ring group absolute left-0 top-0 z-10 flex h-12 w-12 items-center justify-start gap-3 overflow-hidden whitespace-nowrap rounded-full bg-primary px-3.5 text-primary-foreground shadow-md shadow-abyss-900/10 transition-all duration-200 ease-out hover:w-40 hover:shadow-xl"
        >
          <Icon className="h-5 w-5 shrink-0" />
          <span className="text-body-sm font-medium opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            {link.label}
          </span>
        </a>
      </div>
    );
  });

  return (
    <div className="lg:flex lg:items-start">
      {/* Icon rail — sticky rather than fixed to the viewport, so it's confined to this
          flex row's own height (the page content only, not the footer that follows it).
          It pins near the top while you scroll through the content, then scrolls away
          naturally once you reach the end of the content — never sitting on top of the
          footer. No container background, same pill look as the admin dashboard rail. */}
      <aside
        aria-label="Profile sections"
        className="sticky top-24 z-40 hidden w-16 shrink-0 flex-col items-center gap-4 py-2 lg:flex"
      >
        {sectionIcons}
      </aside>

      <div className="min-w-0 flex-1">
        <Section variant="paper">
          <Reveal>
            <Link
              href="/members"
              className="focus-ring inline-block font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
            >
              ← Members
            </Link>
          </Reveal>

          <Reveal delay={0.05} className="mt-8">
            <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Member Profile</p>
            <h1 className="mt-2 font-display text-display-2 text-foreground">{member.name}</h1>
            <p className="mt-3 max-w-2xl text-body-lg text-muted-foreground">
              Full research profile, contact details, and publications.
            </p>
          </Reveal>

          {/* Same icon nav, as a horizontal scrollable row — shown only below the lg breakpoint,
              since the full-height rail on the left is hidden there. */}
          <nav
            aria-label="Profile sections"
            className="mt-6 flex items-center justify-center gap-4 overflow-x-auto py-2 lg:hidden"
          >
            {sectionIcons}
          </nav>

          <div className="mt-10 space-y-6">
            {/* Overview: profile photo left, bio & details right */}
            <Reveal id="overview" as="div" delay={0.1} className="scroll-mt-28 rounded-2xl border border-border bg-card p-6 sm:p-8">
              <div className="grid gap-8 sm:grid-cols-[220px_1fr]">
                <div className="flex flex-col items-center text-center sm:items-start sm:text-left">
                  <InitialsAvatar
                    name={member.name}
                    photoUrl={member.photoUrl}
                    photoPositionX={member.photoPositionX}
                    photoPositionY={member.photoPositionY}
                    photoZoom={member.photoZoom}
                    size="2xl"
                    className="ring-4 ring-border"
                  />
                  <p className="mt-4 font-mono text-label uppercase tracking-wider text-signal-700 dark:text-signal-300">
                    {categoryLabel}
                  </p>
                  <div className="mt-4 w-full border-t border-border pt-3">
                    <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                      Joined MEDIATRON
                    </p>
                    <p className="mt-1 text-body text-card-foreground">{member.joinedYear ?? "—"}</p>
                  </div>

                  {socialLinks.length > 0 && (
                    <div className="mt-4 w-full border-t border-border pt-3">
                      <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Social</p>
                      <div className="mt-2.5 flex flex-wrap justify-center gap-2 sm:justify-start">
                        {socialLinks.map((link) => {
                          const Icon = socialIcons[link.kind] ?? socialPlatformMeta(link.kind).icon;
                          return (
                            <a
                              key={link.href}
                              href={link.href}
                              title={link.label}
                              aria-label={link.label}
                              target={link.href.startsWith("http") ? "_blank" : undefined}
                              rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                              className={cn(
                                "focus-ring flex h-9 w-9 items-center justify-center rounded-full transition-opacity",
                                socialStyles[link.kind] ?? "bg-muted text-foreground",
                              )}
                            >
                              <Icon className="h-4 w-4" />
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="font-display text-heading-3 text-card-foreground">Bio &amp; other details</h2>
                  {/* Table 7: Title and Bio are "—" (not applicable) for a PhD Student —
                      their profile shows thesis info + publications instead. */}
                  {!isPhdStudent && <p className="mt-4 text-body text-muted-foreground">{member.bio}</p>}

                  <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-6 border-t border-border pt-6 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                        Research Interests
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {member.researchInterests.map((interest) => (
                          <Badge key={interest} variant="cyan">
                            {interest}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {axes.length > 0 && (
                      <div className="sm:col-span-2">
                        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">
                          Research Axes
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {axes.map((axis) => (
                            <Link
                              key={axis.id}
                              href={`/research#${axis.slug}`}
                              className="focus-ring rounded-full border border-border px-4 py-1.5 font-mono text-label uppercase tracking-wider text-foreground transition-colors hover:border-primary/50"
                            >
                              {axis.shortTitle}
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Thesis — PhD students only, per the spec's member-profile structure */}
            {isPhdStudent && member.thesisTitle && (
              <Reveal id="thesis" delay={0.12} className="scroll-mt-28 rounded-2xl border border-border bg-card p-6 sm:p-8">
                <h2 className="font-display text-heading-3 text-card-foreground">Thesis</h2>
                <p className="mt-4 text-body text-card-foreground">{member.thesisTitle}</p>
                <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 border-t border-border pt-6 sm:grid-cols-2">
                  <div>
                    <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Supervisor</p>
                    <p className="mt-1.5 text-body text-card-foreground">{member.thesisDirectorName ?? "—"}</p>
                  </div>
                  {member.thesisCoDirectorName && (
                    <div>
                      <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Co-supervisor</p>
                      <p className="mt-1.5 text-body text-card-foreground">{member.thesisCoDirectorName}</p>
                    </div>
                  )}
                  <div>
                    <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Enrollment Year</p>
                    <p className="mt-1.5 text-body text-card-foreground">{member.thesisFirstEnrollmentYear ?? "—"}</p>
                  </div>
                  {member.thesisDefenseDate && (
                    <div>
                      <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Defense Date</p>
                      <p className="mt-1.5 text-body text-card-foreground">
                        {new Date(member.thesisDefenseDate).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  )}
                </div>
              </Reveal>
            )}

            {/* Projects — most recent first */}
            {ownedProjects.length > 0 && (
              <Reveal id="projects" delay={0.15} className="scroll-mt-28">
                <h2 className="font-display text-heading-2 text-foreground">Projects</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {ownedProjects.map((project) => (
                    <ProjectCard key={project.id} project={project} />
                  ))}
                </div>
              </Reveal>
            )}

            {/* Publications — same feature card / filters / search as the public
                /publications listing, scoped to this member and paged 7 at a
                time. Always rendered (with an empty state) rather than only when
                non-empty, so every member's profile has the same set of sections. */}
            <Reveal id="publications" delay={0.15} className="scroll-mt-28">
              <h2 className="font-display text-heading-2 text-foreground">Publications</h2>
              {relatedPublications.length === 0 ? (
                <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card py-16 text-center">
                  <BookOpen className="h-7 w-7 text-muted-foreground" />
                  <p className="text-body-sm text-muted-foreground">No publications yet.</p>
                </div>
              ) : (
                <MemberPublicationsListing publications={relatedPublications} />
              )}
            </Reveal>

            {/* Events — most recent first */}
            {memberEvents.length > 0 && (
              <Reveal id="events" delay={0.15} className="scroll-mt-28">
                <h2 className="font-display text-heading-2 text-foreground">Events</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {memberEvents.map((item) => (
                    <NewsCard key={item.id} item={item} />
                  ))}
                </div>
              </Reveal>
            )}
          </div>
        </Section>
      </div>
    </div>
  );
}
