export interface ResearchAxis {
  id: string;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  keywords: string[];
  accent: "lime" | "cyan";
}

// The 5 academic roles from the members-page spec (Table 4) — used for the
// directory's "by role" filter, default hierarchy sort, and profile badge.
// Members whose grade has no equivalent here (engineers, technical staff)
// carry category === null; they still appear in the directory, just without
// a role badge or a slot in the hierarchy sort.
export type MemberCategory = "professor" | "associate_professor" | "assistant_professor" | "doctor" | "phd_student";

// Table 6: visibility/placement — 'active' is the directory's default view,
// 'alumni' left the lab but is filterable rather than hidden, 'in_memoriam'
// is deceased and always shown in the permanent bottom section with
// deathDate instead of title/email.
export type MemberStatus = "active" | "alumni" | "in_memoriam";

export interface Member {
  id: string;
  slug: string;
  name: string;
  title: string;
  category: MemberCategory | null;
  status: MemberStatus;
  bio: string;
  researchInterests: string[];
  photoUrl?: string;
  // Non-destructive photo framing (see InitialsAvatar). Focal point as a
  // percentage + zoom about it; 50/50/1 == plain object-fit: cover.
  photoPositionX: number;
  photoPositionY: number;
  photoZoom: number;
  axisIds: string[];
  email?: string;
  joinedYear: number | null;
  birthDate?: string | null;
  deathDate?: string | null;
  googleScholar?: string;
  linkedin?: string;
  orcid?: string;
  socialLinks?: Record<string, string>;
  scopusAuthorId?: string;
  scopusDocumentCount?: number;
  // PhD thesis info (category === 'phd_student' only) — shown on the profile
  // page in place of the generic bio/title block, per the spec's
  // member-profile structure.
  thesisTitle?: string;
  thesisDirectorName?: string;
  thesisCoDirectorName?: string;
  thesisFirstEnrollmentYear?: number;
  thesisIsCotutelle?: boolean;
  thesisDefenseDate?: string;
}

export type PublicationType = "journal" | "conference" | "book_chapter" | "preprint";

export interface PublicationAuthorEntry {
  name: string;
  isLabMember: boolean;
  memberSlug: string | null;
}

export interface Publication {
  id: string;
  slug: string;
  title: string;
  authors: string[];
  /** Structured author list (name + whether they're a lab member) — not set
   * by the legacy mock data in lib/data/publications.ts, only by the real
   * API adapter, so the Home page's Latest Publications preview treats it
   * as optional. */
  authorEntries?: PublicationAuthorEntry[];
  venue: string;
  year: number | null;
  /** Full publication date (ISO), when known — `year` alone isn't enough to
   * satisfy "date of publication" on the Home page's Latest Publications preview. */
  date?: string | null;
  /** When this record was last added/updated in the database — used to sort
   * the Home page preview by recency of entry, not by publication date. */
  updatedAt?: string;
  type: PublicationType;
  abstract: string;
  keywords: string[];
  doi?: string;
  /** Table 9's "Classification" — Q1-Q4 for journals, A/B/C for conferences,
   * unset (not ranked) for book chapters/preprints. Journal quartile and
   * conference ranking are distinct columns server-side; merged into one
   * field here since the UI only ever shows one classification badge. */
  classification?: string;
  axisId: string | null;
  featured?: boolean;
  citationCount?: number;
  scopusUrl?: string;
  /** Conference "publisher link" — sometimes the only external reference on
   * older entries that predate DOIs. */
  publisherLink?: string;
  openAccessType?: string;
  /** Free full-text URL (open-access PDF or landing page) used as the first
   * fallback for the detail page's "Read full text" action when no PDF is
   * hosted. Set by scripts/backfill_publication_pdfs.py or by hand. */
  oaUrl?: string;
  pdfUrl?: string;
  pdfDownloadUrl?: string;
  pdfOriginalFilename?: string;
  pdfSizeBytes?: number;
  pdfPageCount?: number;
  coverImageUrl?: string;
  /** Where this publication was found (OpenAlex, Crossref...) — shown as
   * "view original" links so visitors can verify it on the source site. */
  sources?: { name: string; url: string }[];
}

export type ProjectStatus = "ongoing" | "completed" | "upcoming";

export interface ProjectMemberBrief {
  id: string;
  slug: string | null;
  name: string;
}

export type ProjectCategory = "national" | "bilateral" | "multilateral" | "international";

export interface ProjectDeliverable {
  id: string;
  title: string;
  docType: "report" | "poster" | "presentation" | "other";
  url: string;
  downloadUrl: string;
  originalFilename: string;
  createdAt: string;
}

/** Lightweight card for a project's "Associated Publications" block — links
 * to the full /publications/{slug} page, which already shows authors/venue. */
export interface LinkedPublication {
  id: string;
  slug: string | null;
  type: PublicationType;
  title: string;
  year: number | null;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  status: ProjectStatus | null;
  /** Project type — national/bilateral/multilateral/international. */
  category: ProjectCategory | null;
  startYear: number | null;
  endYear?: number;
  funding?: string;
  fundingProgram?: string;
  partners?: string[];
  deliverables?: ProjectDeliverable[];
  publications?: LinkedPublication[];
  owner: string;
  ownerSlug: string | null;
  axisId: string | null;
  tags: string[];
  image?: string;
  members: ProjectMemberBrief[];
}

// Spec Table 15's fixed taxonomy — every news item (including what used to
// be the separate Events resource: seminars/conferences/defenses) is
// exactly one of these, driving the category badge + directory filter.
export type NewsCategory =
  | "phd_defense"
  | "award"
  | "open_opportunity"
  | "seminar"
  | "conference"
  | "partnership"
  | "general";

export interface NewsAttachment {
  id: string;
  label: string | null;
  url: string;
  downloadUrl: string;
  originalFilename: string;
}

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  category: NewsCategory;
  date: string;
  /** Optional second date for multi-day items (conferences, seminars) —
   * spec Table 17's "Important Dates" (plural). */
  endDate?: string;
  excerpt: string;
  content: string;
  tags: string[];
  imageUrl?: string;
  documentUrl?: string;
  documentOriginalFilename?: string;
  attachments: NewsAttachment[];
  sourceUrl?: string;
  sourceName?: string;
  /** Read-only — members linked to this item (e.g. defense committee,
   * seminar participants), populated by the Scopus import script. */
  members: ProjectMemberBrief[];
}

export type OpportunityType = "phd" | "postdoc" | "internship" | "job";

export type OpportunityFieldType =
  | "text"
  | "textarea"
  | "email"
  | "phone"
  | "number"
  | "date"
  | "select"
  | "radio"
  | "checkbox"
  | "file";

export interface OpportunityFormField {
  id: string;
  label: string;
  type: OpportunityFieldType;
  required: boolean;
  options: string[];
  fixed: boolean;
}

export interface Opportunity {
  id: string;
  title: string;
  type: OpportunityType;
  deadline?: string;
  description: string;
  status: "open" | "closed";
  applicationForm: OpportunityFormField[];
  createdAt: string;
}

export interface PartnerInstitution {
  id: string;
  name: string;
  logoUrl: string | null;
  websiteUrl: string | null;
  partnerDescription: string | null;
  partnershipDescription: string | null;
  socialLinks: Record<string, string>;
}
