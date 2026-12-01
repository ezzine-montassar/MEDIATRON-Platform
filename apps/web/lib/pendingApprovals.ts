import { BookOpen, type LucideIcon } from 'lucide-react';
import { adminResourceConfigs } from './adminResourceConfigs';
import { publicationsApi, type PublicationApiOut } from './api';

export interface PendingItem {
  id: string;
  title: string;
  subtitle: string;
  status: string;
  /** Publications only, for now: a link to verify the item on its original
   * source site, and a note when it was matched with lower confidence. */
  sourceUrl?: string;
  note?: string;
}

export interface PendingGroup {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Where "view all" (and the approve/reject actions themselves, on repeat
   * visits) send the lab head for the full, filterable list. */
  href: string;
  items: PendingItem[];
  approve: (id: string) => Promise<unknown>;
  reject: (id: string) => Promise<unknown>;
}

function publicationSubtitle(p: PublicationApiOut): string {
  return [p.journal_name || p.conference_name || p.publisher, p.type].filter(Boolean).join(' · ');
}

/** Pulls every resource that supports the admin/lab_head approval workflow
 * (see approval_workflow.py) plus publications (which has its own bespoke
 * router) and returns only the groups that actually have something pending
 * — one stop for everything currently awaiting the lab head's review,
 * instead of having to check each resource's own page. */
export async function fetchPendingGroups(): Promise<PendingGroup[]> {
  const [resourceGroups, pendingPublications] = await Promise.all([
    Promise.all(
      adminResourceConfigs.map(async (config): Promise<PendingGroup> => {
        const items = (await config.api.listPending()) as Array<Record<string, unknown>>;
        return {
          key: config.key,
          label: config.label,
          icon: config.icon,
          href: `/lab-head/${config.key}`,
          items: items.map((item) => ({
            id: item.id as string,
            title:
              config.titleField === '__fullname'
                ? `${item.first_name} ${item.last_name}`
                : String(item[config.titleField] ?? ''),
            subtitle: config.subtitleFields
              .map((f) => item[f])
              .filter(Boolean)
              .join(' · '),
            status: item.status as string,
          })),
          approve: config.api.approve,
          reject: config.api.reject,
        };
      }),
    ),
    publicationsApi.listPending(),
  ]);

  const publicationsGroup: PendingGroup = {
    key: 'publications',
    label: 'Publications',
    icon: BookOpen,
    href: '/lab-head/publications',
    items: pendingPublications.map((p) => ({
      id: p.id,
      title: p.title,
      subtitle: publicationSubtitle(p),
      status: p.status,
      sourceUrl: p.sources[0]?.source_url,
      note: p.authors.some((a) => a.match_confidence === 'name')
        ? 'Matched by name (no ORCID on file) — verify before approving'
        : undefined,
    })),
    approve: publicationsApi.approve,
    reject: publicationsApi.reject,
  };

  // Every resource that supports the approval workflow gets a section on the
  // page, even with zero items — so the lab head sees a stable checklist
  // ("Publications: nothing pending") rather than sections disappearing.
  return [...resourceGroups, publicationsGroup];
}
