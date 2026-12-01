import Link from "next/link";
import { Users, GraduationCap, FolderKanban, Handshake, BookOpen, Library, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Section } from "@/components/ui/Section";
import { CountUp } from "@/components/motion/CountUp";
import { Reveal } from "@/components/motion/Reveal";
import { cn } from "@/lib/utils";

export function StatsCounters({
  activeMembersCount,
  phdStudentsCount,
  ongoingProjectsCount,
  partnerInstitutionsCount,
  recentPublicationsCount,
  recentPublicationsYear,
  totalPublicationsCount,
}: {
  activeMembersCount: number;
  phdStudentsCount: number;
  ongoingProjectsCount: number;
  partnerInstitutionsCount: number;
  recentPublicationsCount: number;
  recentPublicationsYear: number;
  totalPublicationsCount: number;
}) {
  const stats: { label: string; end: number; icon: LucideIcon; href?: string }[] = [
    { label: "Active Members", end: activeMembersCount, icon: Users, href: "/members" },
    { label: "PhD Students", end: phdStudentsCount, icon: GraduationCap, href: "/members?category=phd" },
    { label: "Ongoing Projects", end: ongoingProjectsCount, icon: FolderKanban, href: "/projects?status=ongoing" },
    { label: "Partner Institutions", end: partnerInstitutionsCount, icon: Handshake, href: "/about#partners" },
    {
      label: "Publications Last Year",
      end: recentPublicationsCount,
      icon: BookOpen,
      href: `/publications?year=${recentPublicationsYear}`,
    },
    { label: "Total Publications", end: totalPublicationsCount, icon: Library, href: "/publications" },
  ];

  return (
    <Section variant="navy" id="stats">
      <Reveal>
        <h2 className="font-display text-display-2 font-semibold text-mist-50">MEDIATRON, by the numbers</h2>
      </Reveal>

      <div className="mt-16 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6 lg:gap-8">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const cardClassName = "group relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-7 transition-colors duration-300 hover:border-signal-400/40 hover:bg-white/[0.06] lg:p-8";
          const cardContent = (
            <>
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-signal-400/60 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-signal-400/10 text-signal-400">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </span>
              {stat.href && (
                <ArrowUpRight className="absolute right-6 top-7 h-4 w-4 -translate-x-1 translate-y-1 text-mist-500 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 lg:right-7" />
              )}
              <CountUp end={stat.end} className="mt-6 block font-display text-display-2 font-semibold text-mist-50" />
              <p className="mt-3 font-mono text-label uppercase tracking-wider text-mist-400">{stat.label}</p>
            </>
          );

          return (
            <Reveal key={stat.label} delay={0.06 * index}>
              {stat.href ? (
                <Link href={stat.href} className={cn(cardClassName, "focus-ring block")}>
                  {cardContent}
                </Link>
              ) : (
                <div className={cardClassName}>{cardContent}</div>
              )}
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
