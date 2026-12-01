import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { membersApi, researchAxesApi } from "@/lib/api";
import { toDisplayMember } from "@/lib/adapters";
import { MembersListing } from "@/components/members/MembersListing";

export const metadata: Metadata = {
  title: "Members",
  description: "Faculty, postdoctoral researchers, PhD candidates, engineers, and alumni of MEDIATRON.",
};

export default async function MembersPage() {
  const [members, axes] = await Promise.all([
    membersApi.list().then((list) => list.map(toDisplayMember)),
    researchAxesApi.list(),
  ]);

  return (
    <Section variant="paper">
      <Reveal>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">The People</p>
        <h1 className="mt-4 font-display text-display-2 text-foreground">Members</h1>
        <p className="mt-4 max-w-2xl text-body-lg text-muted-foreground">
          Faculty, postdoctoral researchers, PhD candidates, research engineers, and alumni driving MEDIATRON&apos;s
          work across networks and telecommunications.
        </p>
      </Reveal>

      <div className="mt-12">
        <MembersListing members={members} axes={axes} />
      </div>
    </Section>
  );
}
