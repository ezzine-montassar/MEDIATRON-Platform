import { request, API_URL, ApiError } from './api';

export type ApprovalStatus = 'confirmed' | 'pending_add' | 'pending_update' | 'pending_delete';

interface ApprovalFields {
  id: string;
  status: ApprovalStatus;
  pending_data: Record<string, unknown> | null;
}

/** Every resource built on the backend's approval_workflow factory exposes
 * the same shape: list (confirmed only), /pending, create, update, delete,
 * approve, reject. One generic client covers all of them. */
function createResourceApi<T extends ApprovalFields>(path: string) {
  return {
    list: () => request<T[]>(`/${path}`),
    listPending: () => request<T[]>(`/${path}/pending`),
    get: (id: string) => request<T>(`/${path}/${id}`),
    create: (data: Record<string, unknown>) =>
      request<T>(`/${path}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: Record<string, unknown>) =>
      request<T>(`/${path}/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    remove: (id: string) => request<T | null>(`/${path}/${id}`, { method: 'DELETE' }),
    approve: (id: string) => request<T | null>(`/${path}/${id}/approve`, { method: 'POST' }),
    reject: (id: string) => request<T | null>(`/${path}/${id}/reject`, { method: 'POST' }),
  };
}

/** Multipart POST of a single file — the shape copy-pasted across
 * uploadImage / uploadAttachment / uploadDeliverable. */
async function uploadFormData<T>(path: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_URL}${path}`, { method: 'POST', credentials: 'include', body: formData });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
  }
  return res.json() as Promise<T>;
}

export interface ProjectMemberBriefApiOut {
  id: string;
  slug: string | null;
  first_name: string;
  last_name: string;
}

export interface ProjectDeliverableApiOut {
  id: string;
  title: string;
  doc_type: 'report' | 'poster' | 'presentation' | 'other';
  url: string;
  download_url: string;
  original_filename: string;
  created_at: string;
}

export interface LinkedPublicationApiOut {
  id: string;
  slug: string | null;
  type: string;
  title: string;
  publication_date: string | null;
}

export interface ProjectApiOut extends ApprovalFields {
  slug: string | null;
  code: string | null;
  category: string | null;
  funding_program: string | null;
  title: string;
  summary: string | null;
  description: string | null;
  project_status: string | null;
  start_year: number | null;
  end_year: number | null;
  coordinator_member_id: string | null;
  coordinator_name: string | null;
  budget_share: string | null;
  funding: string | null;
  partners: string[];
  deliverables: ProjectDeliverableApiOut[];
  publications: LinkedPublicationApiOut[];
  members: ProjectMemberBriefApiOut[];
  axis_id: string | null;
  tags: string[];
  image_media_id: string | null;
  image_url: string | null;
}

export interface ProjectImageApiOut {
  image_media_id: string;
  image_url: string;
}

export interface NewsAttachmentApiOut {
  id: string;
  label: string | null;
  url: string;
  download_url: string;
  original_filename: string;
}

export interface NewsApiOut extends ApprovalFields {
  slug: string | null;
  title: string;
  category: string;
  news_date: string;
  end_date: string | null;
  excerpt: string | null;
  content: string | null;
  tags: string[];
  image_media_id: string | null;
  image_url: string | null;
  document_media_id: string | null;
  document_url: string | null;
  document_download_url: string | null;
  document_original_filename: string | null;
  attachments: NewsAttachmentApiOut[];
  source_url: string | null;
  source_name: string | null;
  members: ProjectMemberBriefApiOut[];
}

export interface NewsImageApiOut {
  image_media_id: string;
  image_url: string;
}

export interface NewsLinkPreviewApiOut {
  suggested_title: string | null;
  suggested_excerpt: string | null;
  suggested_source_name: string | null;
  image_media_id: string | null;
  image_url: string | null;
  document_media_id: string | null;
  document_url: string | null;
  document_original_filename: string | null;
}

export type OpportunityFieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'file';

export interface OpportunityFormField {
  id: string;
  label: string;
  type: OpportunityFieldType;
  required: boolean;
  options: string[];
  fixed: boolean;
}

export interface OpportunityApiOut extends ApprovalFields {
  title: string;
  opportunity_type: string;
  deadline: string | null;
  description: string;
  open_status: string;
  application_form: OpportunityFormField[];
}

export interface OpportunityApplicationFileAnswer {
  media_id: string;
  filename: string;
  url: string | null;
}

export type OpportunityApplicationAnswerValue = string | string[] | OpportunityApplicationFileAnswer | null;

export interface OpportunityApplicationApiOut {
  id: string;
  opportunity_id: string;
  answers: Record<string, OpportunityApplicationAnswerValue>;
  reviewed: boolean;
  created_at: string;
}

export interface MemberApiOutFull extends ApprovalFields {
  slug: string | null;
  first_name: string;
  last_name: string;
  email: string;
  national_id: string | null;
  passport_number: string | null;
  nationality: string | null;
  phone: string | null;
  grade: string | null;
  category: string | null;
  institution: string | null;
  specialty: string | null;
  joined_year: number | null;
  member_status: 'active' | 'alumni' | 'in_memoriam';
  death_date: string | null;
  axis_ids: string[];
  title: string | null;
  bio: string | null;
  thesis_title: string | null;
  thesis_director_name: string | null;
  thesis_co_director_name: string | null;
  thesis_first_enrollment_year: number | null;
  thesis_is_cotutelle: boolean;
  thesis_defense_date: string | null;
}

export const adminMembersApi = {
  ...createResourceApi<MemberApiOutFull>('members'),
  setAxes: (memberId: string, axisIds: string[]) =>
    request<MemberApiOutFull>(`/members/${memberId}/axes`, {
      method: 'PUT',
      body: JSON.stringify({ axis_ids: axisIds }),
    }),
};
export const adminProjectsApi = {
  ...createResourceApi<ProjectApiOut>('projects'),
  setMembers: (projectId: string, memberIds: string[]) =>
    request<ProjectApiOut>(`/projects/${projectId}/members`, {
      method: 'PUT',
      body: JSON.stringify({ member_ids: memberIds }),
    }),
  uploadDeliverable: async (projectId: string, file: File, title: string, docType: string): Promise<ProjectDeliverableApiOut> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('doc_type', docType);
    const res = await fetch(`${API_URL}/projects/${projectId}/deliverables`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
    }
    return res.json() as Promise<ProjectDeliverableApiOut>;
  },
  removeDeliverable: (deliverableId: string) =>
    request<null>(`/projects/deliverables/${deliverableId}`, { method: 'DELETE' }),
  uploadImage: (file: File) => uploadFormData<ProjectImageApiOut>('/projects/image', file),
  uploadImageFromUrl: (url: string) =>
    request<ProjectImageApiOut>('/projects/image-from-url', { method: 'POST', body: JSON.stringify({ url }) }),
};
export const adminNewsApi = {
  ...createResourceApi<NewsApiOut>('news'),
  uploadImage: (file: File) => uploadFormData<NewsImageApiOut>('/news/image', file),
  uploadImageFromUrl: (url: string) =>
    request<NewsImageApiOut>('/news/image-from-url', { method: 'POST', body: JSON.stringify({ url }) }),
  fetchLinkPreview: (url: string) =>
    request<NewsLinkPreviewApiOut>('/news/link-preview', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  uploadAttachment: async (newsId: string, file: File, label?: string): Promise<NewsAttachmentApiOut> => {
    const formData = new FormData();
    formData.append('file', file);
    if (label) formData.append('label', label);
    const res = await fetch(`${API_URL}/news/${newsId}/attachments`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
    }
    return res.json() as Promise<NewsAttachmentApiOut>;
  },
  removeAttachment: (attachmentId: string) =>
    request<null>(`/news/attachments/${attachmentId}`, { method: 'DELETE' }),
};
export interface PartnerInstitutionApiOut extends ApprovalFields {
  name: string;
  logo_media_id: string | null;
  logo_url: string | null;
  website_url: string | null;
  partner_description: string | null;
  partnership_description: string | null;
  social_links: Record<string, string>;
}

export interface PartnerLogoApiOut {
  logo_media_id: string;
  logo_url: string;
}

export const adminPartnersApi = {
  ...createResourceApi<PartnerInstitutionApiOut>('partners'),
  uploadLogo: async (file: File): Promise<PartnerLogoApiOut> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_URL}/partners/logo`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
    }
    return res.json() as Promise<PartnerLogoApiOut>;
  },
};

export const adminOpportunitiesApi = {
  ...createResourceApi<OpportunityApiOut>('opportunities'),
  listApplications: (opportunityId: string) =>
    request<OpportunityApplicationApiOut[]>(`/opportunities/${opportunityId}/applications`),
  setApplicationReviewed: (applicationId: string, reviewed: boolean) =>
    request<OpportunityApplicationApiOut>(`/opportunities/applications/${applicationId}`, {
      method: 'PATCH',
      body: JSON.stringify({ reviewed }),
    }),
  removeApplication: (applicationId: string) =>
    request<null>(`/opportunities/applications/${applicationId}`, { method: 'DELETE' }),
};

export interface PublicationDiscoveryErrorApiOut {
  member_id: string | null;
  message: string;
}

/** One row of a run's live activity feed. `kind` decides how it renders:
 *  - `member`      — an author lookup on an external site (also the default
 *                    for older entries saved before the feed was typed).
 *  - `publication` — a new pending publication the run just created.
 *  - `phase`       — a milestone divider ("Comparing 512 candidates…"). */
export interface PublicationDiscoveryLogEntryApiOut {
  kind: 'member' | 'publication' | 'phase';
  ts: string | null;
  // kind === 'member'
  member: string | null;
  member_id: string | null;
  source: string | null;
  confidence: 'orcid' | 'name' | null;
  found: number | null;
  note: string | null;
  // kind === 'publication'
  title: string | null;
  doi: string | null;
  url: string | null;
  pub_type: 'journal' | 'conference' | 'book_chapter' | 'preprint' | null;
  year: number | null;
  members: string[];
  matched_by: 'orcid' | 'name' | null;
  crossref_verified: boolean | null;
  // kind === 'phase'
  message: string | null;
}

export interface PublicationDiscoveryRunApiOut {
  id: string;
  status: 'running' | 'completed' | 'failed';
  triggered_by: string | null;
  started_at: string;
  finished_at: string | null;
  members_scanned: number;
  /** Total active members the run set out to scan — the denominator for the
   * live progress bar. 0 for runs recorded before this was tracked. */
  members_total: number;
  candidates_found: number;
  publications_created: number;
  duplicates_skipped: number;
  errors: PublicationDiscoveryErrorApiOut[];
  /** What the job is doing right now (e.g. "Searching OpenAlex for X...") —
   * null once the run has finished. */
  current_step: string | null;
  /** One entry per member scanned so far, in order — lets the Lab Head see
   * exactly which site/member was consulted and what was found. */
  log: PublicationDiscoveryLogEntryApiOut[];
}

/** When the next automatic run is due (drives the panel's countdown), plus
 * what's needed to draw how far through the interval we currently are. */
export interface PublicationDiscoveryScheduleApiOut {
  next_run_at: string | null;
  interval_months: number;
  last_completed_at: string | null;
  is_running: boolean;
}

/** Automated publication discovery (free OpenAlex/Crossref lookup) — the Lab
 * Head can trigger it on demand; it also runs automatically every 6 months
 * (see app/publication_discovery.py). Discovered publications land as
 * pending_add and show up in the normal Pending Approvals review. */
export const publicationDiscoveryApi = {
  run: () => request<PublicationDiscoveryRunApiOut>('/publications/discovery/run', { method: 'POST' }),
  listRuns: (limit = 10) => request<PublicationDiscoveryRunApiOut[]>(`/publications/discovery/runs?limit=${limit}`),
  schedule: () => request<PublicationDiscoveryScheduleApiOut>('/publications/discovery/schedule'),
  deleteRun: (id: string) => request<null>(`/publications/discovery/runs/${id}`, { method: 'DELETE' }),
};

/** Only Admin may call this (spec Table 2: "Assign Head of Lab role" is
 * Admin-exclusive) — the API itself also only accepts 'member'/'lab_head'
 * here now; Admin accounts are seeded at deployment, never assigned. */
export const adminRoleApi = {
  setRole: (memberId: string, role: 'member' | 'lab_head') =>
    request<MemberApiOutFull>(`/members/${memberId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
};

export interface AccountStatus {
  member_id: string;
  has_account: boolean;
  role: 'member' | 'admin' | 'lab_head' | null;
  is_active: boolean | null;
}

export const memberAccountsApi = {
  listStatus: () => request<AccountStatus[]>('/members/account-status'),
  createAccount: (memberId: string, password: string) =>
    request<AccountStatus>(`/members/${memberId}/create-account`, {
      method: 'POST',
      body: JSON.stringify({ password, role: 'member' }),
    }),
  /** Lab Head only — spec §2.4: "The Head of Lab may also manually activate
   * or deactivate any user account at any time through the administration
   * panel." */
  setActive: (memberId: string, isActive: boolean) =>
    request<AccountStatus>(`/members/${memberId}/account-status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    }),
};
