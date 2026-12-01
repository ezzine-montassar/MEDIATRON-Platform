import {
  Users,
  FolderKanban,
  Newspaper,
  Briefcase,
  Handshake,
  type LucideIcon,
} from 'lucide-react';
import {
  adminMembersApi,
  adminProjectsApi,
  adminNewsApi,
  adminOpportunitiesApi,
  adminPartnersApi,
  type MemberApiOutFull,
  type ProjectApiOut,
  type NewsApiOut,
  type OpportunityApiOut,
  type PartnerInstitutionApiOut,
} from './adminApi';
import type { AccentColor } from './adminTheme';
import type { FilterBarSelect, FilterOption } from './filters/types';
import {
  buildNewsFacets,
  buildNewsSelects,
  emptyNewsFilterState,
  matchesNewsFilters,
  type NewsFilterRow,
} from './filters/news';
import {
  buildProjectFacets,
  buildProjectSelects,
  emptyProjectFilterState,
  matchesProjectFilters,
  type ProjectFilterRow,
} from './filters/projects';

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox' | 'tags' | 'member-select';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
}

type Row = Record<string, unknown>;
type FilterState = Record<string, string>;

/** Wires a generic `AdminResourceSection` list to the same filter definitions
 * (`lib/filters/*`) the public listing for that resource uses, so a visitor
 * and the lab head see the same filters in the same order. */
export interface AdminResourceFilterSpec {
  searchPlaceholder: string;
  /** Section must load research axes for an option list. */
  needsAxes?: boolean;
  /** Section must load members for an option list. */
  needsMembers?: boolean;
  emptyState: () => FilterState;
  buildSelects: (args: {
    state: FilterState;
    setField: (id: string, value: string) => void;
    items: Row[];
    axes: FilterOption[];
    members: FilterOption[];
  }) => FilterBarSelect[];
  matches: (item: Row, state: FilterState) => boolean;
}

const str = (v: unknown): string => (v == null ? '' : String(v));

function newsFilterRow(i: Row): NewsFilterRow {
  return {
    title: str(i.title),
    excerpt: str(i.excerpt),
    content: str(i.content),
    category: str(i.category),
    date: str(i.news_date),
  };
}

function projectFilterRow(i: Row): ProjectFilterRow {
  const members = (i.members as { id: string }[] | undefined) ?? [];
  const coordinator = i.coordinator_member_id as string | null | undefined;
  return {
    title: str(i.title),
    summary: str(i.summary),
    description: str(i.description),
    status: (i.project_status as string | null) ?? null,
    category: (i.category as string | null) ?? null,
    axisId: (i.axis_id as string | null) ?? null,
    startYear: (i.start_year as number | null) ?? null,
    memberIds: [...members.map((m) => m.id), ...(coordinator ? [coordinator] : [])],
    tags: (i.tags as string[] | undefined) ?? [],
  };
}

// `AdminResourceSection` keeps its filter state as a loose `Record<string,
// string>`; the shared builders take a typed `Partial<State>` patch. Both
// states are all-string, so bridging is a cast at this one seam.
const objectPatch =
  (setField: (id: string, value: string) => void) =>
  (next: Record<string, string>) => {
    for (const [key, value] of Object.entries(next)) setField(key, value);
  };

const newsResourceFilters: AdminResourceFilterSpec = {
  searchPlaceholder: 'Search by title or content...',
  emptyState: () => emptyNewsFilterState() as unknown as FilterState,
  buildSelects: ({ state, setField, items }) =>
    buildNewsSelects(
      state as never,
      objectPatch(setField) as never,
      buildNewsFacets(items.map(newsFilterRow)),
    ),
  matches: (item, state) => matchesNewsFilters(newsFilterRow(item), state as never),
};

const projectResourceFilters: AdminResourceFilterSpec = {
  searchPlaceholder: 'Search by title or description...',
  needsAxes: true,
  needsMembers: true,
  emptyState: () => emptyProjectFilterState() as unknown as FilterState,
  buildSelects: ({ state, setField, items, axes, members }) =>
    buildProjectSelects(
      state as never,
      objectPatch(setField) as never,
      buildProjectFacets(items.map(projectFilterRow), axes, members),
    ),
  matches: (item, state) => matchesProjectFilters(projectFilterRow(item), state as never),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface AdminResourceConfig<T = any> {
  key: string;
  label: string;
  singular: string;
  icon: LucideIcon;
  /** Accent color for this resource's Add/Edit/list pages. */
  accent: AccentColor;
  /** Which roles may manage this resource — drives the sidebar and route access. */
  roles: Array<'admin' | 'lab_head'>;
  api: {
    list: () => Promise<T[]>;
    listPending: () => Promise<T[]>;
    get: (id: string) => Promise<T>;
    create: (data: Record<string, unknown>) => Promise<T>;
    update: (id: string, data: Record<string, unknown>) => Promise<T>;
    remove: (id: string) => Promise<T | null>;
    approve: (id: string) => Promise<T | null>;
    reject: (id: string) => Promise<T | null>;
  };
  fields: FieldDef[];
  titleField: string;
  subtitleFields: string[];
  /** Optional key into each item for a thumbnail image URL, shown on list
   * cards when present (e.g. 'image_url'). */
  imageUrlField?: string;
  /** Shared filter definitions for this resource's list (matches the public
   * listing). When absent, the section shows a search box only. */
  resourceFilters?: AdminResourceFilterSpec;
}

export const adminResourceConfigs: AdminResourceConfig[] = [
  {
    key: 'members',
    label: 'Members',
    singular: 'member',
    icon: Users,
    accent: 'indigo',
    roles: ['lab_head'],
    api: adminMembersApi,
    titleField: '__fullname',
    subtitleFields: ['grade', 'email'],
    fields: [
      { name: 'first_name', label: 'First name', type: 'text', required: true },
      { name: 'last_name', label: 'Last name', type: 'text', required: true },
      { name: 'email', label: 'Email', type: 'text', required: true },
      { name: 'grade', label: 'Grade', type: 'text' },
      {
        name: 'category',
        label: 'Role',
        type: 'select',
        options: ['professor', 'associate_professor', 'assistant_professor', 'doctor', 'phd_student'],
      },
      { name: 'institution', label: 'Institution', type: 'text' },
      { name: 'phone', label: 'Phone', type: 'text' },
      { name: 'thesis_title', label: 'Thesis title (PhD students)', type: 'text' },
      { name: 'thesis_director_name', label: 'Thesis director (PhD students)', type: 'text' },
      { name: 'thesis_co_director_name', label: 'Thesis co-director (PhD students)', type: 'text' },
      { name: 'thesis_first_enrollment_year', label: 'First enrollment year (PhD students)', type: 'number' },
      { name: 'thesis_is_cotutelle', label: 'Cotutelle thesis', type: 'checkbox' },
      { name: 'thesis_defense_date', label: 'Thesis defense date', type: 'date' },
    ],
  } as AdminResourceConfig<MemberApiOutFull>,
  {
    key: 'projects',
    label: 'Projects',
    singular: 'project',
    icon: FolderKanban,
    accent: 'violet',
    roles: ['lab_head'],
    api: adminProjectsApi,
    resourceFilters: projectResourceFilters,
    titleField: 'title',
    subtitleFields: ['project_status', 'coordinator_name'],
    imageUrlField: 'image_url',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'summary', label: 'Summary', type: 'textarea' },
      { name: 'category', label: 'Category', type: 'select', options: ['national', 'bilateral', 'multilateral'] },
      { name: 'funding_program', label: 'Funding program', type: 'text' },
      { name: 'project_status', label: 'Status', type: 'select', options: ['ongoing', 'completed', 'upcoming'] },
      { name: 'start_year', label: 'Start year', type: 'number' },
      { name: 'end_year', label: 'End year', type: 'number' },
      { name: 'coordinator_name', label: 'Coordinator', type: 'text' },
      { name: 'budget_share', label: 'Budget share', type: 'text' },
      { name: 'funding', label: 'Funding', type: 'text' },
      { name: 'partners', label: 'Partners (comma-separated)', type: 'tags' },
      { name: 'tags', label: 'Tags (comma-separated)', type: 'tags' },
    ],
  } as AdminResourceConfig<ProjectApiOut>,
  {
    key: 'events',
    label: 'Events',
    singular: 'event',
    icon: Newspaper,
    accent: 'orange',
    roles: ['admin', 'lab_head'],
    api: adminNewsApi,
    resourceFilters: newsResourceFilters,
    titleField: 'title',
    subtitleFields: ['news_date', 'source_name'],
    imageUrlField: 'image_url',
    fields: [
      // source_url/source_name are handled by NewsLinkPreviewField (see
      // AddResourcePage/EditResourcePage's isNews branch) instead of the
      // generic fields grid, since that field also drives the "fetch
      // preview" extraction — but they're still read/written through this
      // same form state under the hood, just not auto-rendered here.
      { name: 'title', label: 'Title', type: 'text', required: true },
      {
        name: 'category',
        label: 'Category',
        type: 'select',
        required: true,
        options: ['phd_defense', 'award', 'open_opportunity', 'seminar', 'conference', 'partnership', 'general'],
      },
      { name: 'news_date', label: 'Date', type: 'date', required: true },
      { name: 'end_date', label: 'End date (multi-day events)', type: 'date' },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea' },
      { name: 'content', label: 'Content — Markdown supported (optional if a source link is provided)', type: 'textarea' },
      { name: 'tags', label: 'Tags (comma-separated)', type: 'tags' },
    ],
  } as AdminResourceConfig<NewsApiOut>,
  {
    key: 'opportunities',
    label: 'Opportunities',
    singular: 'opportunity',
    icon: Briefcase,
    accent: 'sky',
    roles: ['lab_head'],
    api: adminOpportunitiesApi,
    titleField: 'title',
    subtitleFields: ['opportunity_type', 'open_status'],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'opportunity_type', label: 'Type', type: 'select', options: ['phd', 'postdoc', 'internship', 'job'], required: true },
      { name: 'deadline', label: 'Deadline', type: 'date' },
      { name: 'description', label: 'Description', type: 'textarea', required: true },
      { name: 'open_status', label: 'Status', type: 'select', options: ['open', 'closed'] },
    ],
  } as AdminResourceConfig<OpportunityApiOut>,
  {
    key: 'partners',
    label: 'Partner Institutions',
    singular: 'partner institution',
    icon: Handshake,
    accent: 'teal',
    roles: ['lab_head'],
    api: adminPartnersApi,
    titleField: 'name',
    subtitleFields: ['website_url'],
    imageUrlField: 'logo_url',
    fields: [
      // logo_media_id and social_links are handled by PartnerLogoField /
      // PartnerSocialLinksField (see AddResourcePage/EditResourcePage's
      // isPartners branch) instead of the generic fields grid, same as
      // News's image/link-preview fields.
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'website_url', label: 'Website', type: 'text' },
      { name: 'partner_description', label: 'About this institution', type: 'textarea' },
      { name: 'partnership_description', label: 'About the partnership with MEDIATRON', type: 'textarea' },
    ],
  } as AdminResourceConfig<PartnerInstitutionApiOut>,
];

export function getAdminResourceConfig(key: string): AdminResourceConfig | undefined {
  return adminResourceConfigs.find((c) => c.key === key);
}
