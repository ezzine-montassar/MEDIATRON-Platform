import Link from "next/link";
import type { Member } from "@/lib/data/types";
import { Badge } from "@/components/ui/Badge";
import { TiltCard } from "@/components/motion/TiltCard";
import { cn } from "@/lib/utils";
import { InitialsAvatar } from "./InitialsAvatar";

export const categoryBadgeVariant: Record<NonNullable<Member["category"]>, "lime" | "cyan" | "neutral"> = {
  professor: "lime",
  associate_professor: "lime",
  assistant_professor: "cyan",
  doctor: "cyan",
  phd_student: "cyan",
};

export const categoryLabels: Record<NonNullable<Member["category"]>, string> = {
  professor: "Professor",
  associate_professor: "Associate Professor",
  assistant_professor: "Assistant Professor",
  doctor: "Doctor",
  phd_student: "PhD Student",
};

// Hover-state overrides per badge variant so labels stay readable once the
// card background flips to near-black. Lime pills are already self-contrasting.
const categoryBadgeHoverClass: Record<NonNullable<Member["category"]>, string> = {
  professor: "",
  associate_professor: "",
  assistant_professor: "group-hover:border-signal-400/40 group-hover:bg-signal-400/20 group-hover:text-signal-300",
  doctor: "group-hover:border-signal-400/40 group-hover:bg-signal-400/20 group-hover:text-signal-300",
  phd_student: "group-hover:border-signal-400/40 group-hover:bg-signal-400/20 group-hover:text-signal-300",
};

function yearOf(isoDate: string | null | undefined): string {
  if (!isoDate) return "?";
  return String(new Date(isoDate).getFullYear());
}

/** In Memoriam card, per Figure 2: photo + name + years (YYYY—YYYY) instead
 * of the usual title/email/role — a deliberately different, quieter layout. */
function InMemoriamCard({ member }: { member: Member }) {
  return (
    <TiltCard className="h-full">
      <Link
        href={`/members/${member.slug}`}
        className="focus-ring group flex h-full flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center opacity-80 transition-colors hover:border-primary/50 hover:bg-abyss-900"
      >
        <InitialsAvatar
          name={member.name}
          photoUrl={member.photoUrl}
          photoPositionX={member.photoPositionX}
          photoPositionY={member.photoPositionY}
          photoZoom={member.photoZoom}
          size="lg"
          className="grayscale"
        />
        <div>
          <h3 className="font-display text-heading-3 text-card-foreground transition-colors group-hover:text-mist-50">
            {member.name}
          </h3>
          <p className="mt-1 font-mono text-label text-muted-foreground transition-colors group-hover:text-mist-300">
            {yearOf(member.birthDate)}—{yearOf(member.deathDate)}
          </p>
        </div>
      </Link>
    </TiltCard>
  );
}

export function MemberCard({ member }: { member: Member }) {
  if (member.status === "in_memoriam") return <InMemoriamCard member={member} />;

  const isAlumni = member.status === "alumni";

  return (
    <TiltCard className="h-full">
      <Link
        href={`/members/${member.slug}`}
        className={cn(
          "focus-ring group flex h-full flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center transition-colors hover:border-primary/50 hover:bg-abyss-900",
          isAlumni && "opacity-70",
        )}
      >
        <InitialsAvatar
          name={member.name}
          photoUrl={member.photoUrl}
          photoPositionX={member.photoPositionX}
          photoPositionY={member.photoPositionY}
          photoZoom={member.photoZoom}
          size="lg"
          className={cn(isAlumni && "grayscale")}
        />
        <div>
          <h3 className="font-display text-heading-3 text-card-foreground transition-colors group-hover:text-mist-50">
            {member.name}
          </h3>
          <p className="mt-1 text-body-sm text-muted-foreground transition-colors group-hover:text-mist-300">
            {member.title}
          </p>
          {member.email && (
            <p className="mt-0.5 text-body-sm text-muted-foreground transition-colors group-hover:text-mist-300">
              {member.email}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {member.category && (
            <Badge
              variant={categoryBadgeVariant[member.category]}
              className={cn("transition-colors", categoryBadgeHoverClass[member.category])}
            >
              {categoryLabels[member.category]}
            </Badge>
          )}
          {isAlumni && (
            <Badge variant="neutral" className="group-hover:border-white/20 group-hover:bg-white/10 group-hover:text-mist-100">
              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
              Alumni
            </Badge>
          )}
        </div>
      </Link>
    </TiltCard>
  );
}
