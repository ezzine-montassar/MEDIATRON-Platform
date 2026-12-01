"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Member } from "@/lib/data/types";
import type { ResearchAxisApiOut } from "@/lib/api";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { FilterBar } from "@/components/ui/FilterBar";
import { cn } from "@/lib/utils";
import {
  MEMBER_ROLE_OPTIONS,
  buildMemberSelects,
  compareMembersByRoleThenName,
  emptyMemberFilterState,
  groupMembersByRole,
  isMemberFilterDirty,
  matchesMemberFilters,
  type MemberFilterState,
} from "@/lib/filters/members";
import { categoryLabels } from "./MemberCard";
import { InitialsAvatar } from "./InitialsAvatar";

const ROLE_VALUES = MEMBER_ROLE_OPTIONS.map((opt) => opt.value);

// Table 6: members sort by role hierarchy by default — Professors, then
// Associate, Assistant, Doctors, PhD Students — alphabetical within each
// group, and rendered as one titled block per role (engineers/staff last).
// The rank + group order live in lib/filters/members.ts so the admin table
// groups identically.

function yearOf(isoDate: string | null | undefined): string {
  if (!isoDate) return "?";
  return String(new Date(isoDate).getFullYear());
}

/** Research interests arrive as free text — often one comma-joined string.
 * Split into short, de-duplicated chips; drop anything too long to sit on a pill. */
function toInterestChips(list: string[]): string[] {
  const out: string[] = [];
  for (const raw of list) {
    for (const piece of raw.split(/[;,/·|]|\s-\s/)) {
      const t = piece.trim();
      if (t && t.length <= 32 && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
    }
  }
  return out;
}

/** Directory card: avatar + name + role, then a wrap of interest chips —
 * the horizontal layout from the reference "Users" grid. */
function MemberGridCard({ member, axisLabels }: { member: Member; axisLabels: Map<string, string> }) {
  const dimmed = member.status === "alumni" || member.status === "in_memoriam";
  // One consistent role label for everyone, matching the filter dropdown; members
  // outside the role hierarchy (engineers, staff) fall back to their free-text
  // grade/title since that is the only role information they carry.
  const roleLine = member.category ? categoryLabels[member.category] : member.title;
  // Bottom chips say what the member works on — parsed research interests, or
  // their research axes as a fallback. Never the role: it is already shown above.
  const axisChips = member.axisIds
    .map((id) => axisLabels.get(id))
    .filter((label): label is string => Boolean(label));
  const interestChips = toInterestChips(member.researchInterests);
  const chips =
    member.status === "in_memoriam"
      ? []
      : (interestChips.length > 0 ? interestChips : axisChips).slice(0, 3);

  return (
    <Link
      href={`/members/${member.slug}`}
      className={cn(
        "focus-ring group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
        dimmed && "opacity-75",
      )}
    >
      <div className="flex items-start gap-4">
        <InitialsAvatar
          name={member.name}
          photoUrl={member.photoUrl}
          photoPositionX={member.photoPositionX}
          photoPositionY={member.photoPositionY}
          photoZoom={member.photoZoom}
          size="md"
          className={cn(dimmed && "grayscale")}
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-heading-3 text-card-foreground transition-colors group-hover:text-primary">
            {member.name}
          </h3>
          {member.status === "in_memoriam" ? (
            <p className="mt-0.5 font-mono text-label text-muted-foreground">
              {yearOf(member.birthDate)}—{yearOf(member.deathDate)}
            </p>
          ) : roleLine ? (
            <p className="mt-0.5 truncate text-body-sm text-muted-foreground">{roleLine}</p>
          ) : null}
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <span
              key={chip}
              className="rounded-full bg-muted px-2.5 py-0.5 text-label text-muted-foreground"
            >
              {chip}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
}

export function MembersListing({ members, axes = [] }: { members: Member[]; axes?: ResearchAxisApiOut[] }) {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category");
  const seededCategory = categoryParam && ROLE_VALUES.includes(categoryParam) ? categoryParam : null;

  // The public directory defaults to Active members; In Memoriam has its own
  // permanent block below, unaffected by this filter.
  const baseline = useMemo<MemberFilterState>(
    () => emptyMemberFilterState({ category: seededCategory, status: "active" }),
    [seededCategory],
  );
  const [state, setState] = useState<MemberFilterState>(baseline);
  const patch = (next: Partial<MemberFilterState>) => setState((prev) => ({ ...prev, ...next }));

  const axisFilterOptions = useMemo(
    () => axes.map((axis) => ({ value: axis.id, label: axis.short_title ?? axis.title })),
    [axes],
  );
  const axisLabels = useMemo(
    () => new Map(axisFilterOptions.map((o) => [o.value, o.label])),
    [axisFilterOptions],
  );
  // No Status select on the public directory: the main list stays Active-only
  // (the baseline below), and In Memoriam has its own permanent block.
  const selects = buildMemberSelects(state, patch, {
    axes: axisFilterOptions,
    includeStatus: false,
  });

  const mainMembers = useMemo(
    () =>
      members
        .filter((member) => matchesMemberFilters(member, state))
        .sort(compareMembersByRoleThenName),
    [members, state],
  );

  // Same list, split into the titled role blocks — highest role first,
  // alphabetical within each (mainMembers is already sorted that way, so
  // each bucket comes out ordered).
  const memberGroups = useMemo(
    () => groupMembersByRole(mainMembers, (member) => member.category),
    [mainMembers],
  );

  // A single-role filter already names the group — don't repeat it as a
  // block heading.
  const showGroupHeadings = state.role === "all";

  // In Memoriam is a permanent bottom block (Figure 2) — always shown, matched
  // against every filter *except* status.
  const inMemoriamMembers = useMemo(
    () =>
      members
        .filter(
          (member) =>
            member.status === "in_memoriam" &&
            matchesMemberFilters(member, { ...state, status: "all" }),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [members, state],
  );

  const hasResults = mainMembers.length > 0 || inMemoriamMembers.length > 0;

  return (
    <div>
      <FilterBar
        search={state.search}
        onSearchChange={(v) => patch({ search: v })}
        searchPlaceholder="Search members"
        selects={selects}
        isDirty={isMemberFilterDirty(state, baseline)}
        onReset={() => setState(baseline)}
      />

      {hasResults && (
        <p className="mt-8 font-mono text-label uppercase tracking-wider text-muted-foreground">
          Members <span className="text-foreground">— {mainMembers.length}</span>
        </p>
      )}

      {!hasResults ? (
        <p className="mt-10 text-body text-muted-foreground">No members match your search.</p>
      ) : (
        <div className="mt-4 space-y-14">
          {memberGroups.map((group) => (
            <section key={group.key}>
              {showGroupHeadings && (
                <h2 className="font-display text-heading-3 text-foreground">
                  {group.label}{" "}
                  <span className="text-muted-foreground">— {group.members.length}</span>
                </h2>
              )}
              <StaggerList
                className={cn(
                  "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3",
                  showGroupHeadings && "mt-6",
                )}
              >
                {group.members.map((member) => (
                  <StaggerItem key={member.id} className="h-full">
                    <MemberGridCard member={member} axisLabels={axisLabels} />
                  </StaggerItem>
                ))}
              </StaggerList>
            </section>
          ))}

          {inMemoriamMembers.length > 0 && (
            <div>
              <h2 className="font-display text-heading-2 text-foreground">
                In Memoriam <span className="text-muted-foreground">— {inMemoriamMembers.length}</span>
              </h2>
              <p className="mt-2 text-body-sm text-muted-foreground">
                Members of MEDIATRON no longer with us — kept here in remembrance.
              </p>
              <StaggerList className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {inMemoriamMembers.map((member) => (
                  <StaggerItem key={member.id} className="h-full">
                    <MemberGridCard member={member} axisLabels={axisLabels} />
                  </StaggerItem>
                ))}
              </StaggerList>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
