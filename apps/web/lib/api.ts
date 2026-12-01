export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
  }
  return res.json() as Promise<T>;
}

export interface MessageResponse {
  message: string;
  expires_in_seconds: number;
}

export interface UserOut {
  id: string;
  email: string;
  role: string;
  first_name: string | null;
  last_name: string | null;
  has_member_profile: boolean;
}

export interface RegisterStartResponse {
  status: 'verification_sent' | 'account_exists';
  message: string;
}

export const authApi = {
  registerStart: (email: string) =>
    request<RegisterStartResponse>('/auth/register/start', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  registerComplete: (token: string, password: string) =>
    request<UserOut>('/auth/register/complete', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
  loginStart: (email: string, password: string) =>
    request<MessageResponse>('/auth/login/start', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  loginVerify: (email: string, code: string) =>
    request<UserOut>('/auth/login/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  logout: () => request<MessageResponse>('/auth/logout', { method: 'POST' }),
  me: () => request<UserOut>('/auth/me'),
};

export type MemberRole = 'professor' | 'associate_professor' | 'assistant_professor' | 'doctor' | 'phd_student';

export interface MemberApiOut {
  id: string;
  slug: string | null;
  first_name: string;
  last_name: string;
  email: string;
  grade: string | null;
  category: MemberRole | null;
  institution: string | null;
  title: string | null;
  bio: string | null;
  research_interests: string[];
  photo_media_id: string | null;
  photo_url: string | null;
  photo_position_x: number;
  photo_position_y: number;
  photo_zoom: number;
  axis_ids: string[];
  joined_year: number | null;
  birth_date: string | null;
  google_scholar_url: string | null;
  linkedin_url: string | null;
  orcid: string | null;
  social_links: Record<string, string>;
  national_id: string | null;
  passport_number: string | null;
  nationality: string | null;
  phone: string | null;
  specialty: string | null;
  member_status: 'active' | 'alumni' | 'in_memoriam';
  death_date: string | null;
  status: string;
  pending_data: Record<string, unknown> | null;
  scopus_author_id: string | null;
  scopus_document_count: number | null;
  thesis_title: string | null;
  thesis_director_name: string | null;
  thesis_co_director_name: string | null;
  thesis_first_enrollment_year: number | null;
  thesis_is_cotutelle: boolean;
  thesis_defense_date: string | null;
}

export interface MemberSelfUpdate {
  first_name?: string;
  last_name?: string;
  title?: string;
  bio?: string;
  joined_year?: number | null;
  research_interests?: string[];
  photo_media_id?: string | null;
  photo_position_x?: number;
  photo_position_y?: number;
  photo_zoom?: number;
  google_scholar_url?: string | null;
  linkedin_url?: string | null;
  orcid?: string | null;
  social_links?: Record<string, string>;
  thesis_title?: string | null;
  thesis_director_name?: string | null;
  thesis_co_director_name?: string | null;
  thesis_first_enrollment_year?: number | null;
  thesis_is_cotutelle?: boolean;
  thesis_defense_date?: string | null;
}

export interface MemberPhotoApiOut {
  photo_media_id: string;
  photo_url: string;
}

export const membersApi = {
  list: () => request<MemberApiOut[]>('/members'),
  getBySlug: async (slug: string): Promise<MemberApiOut | null> => {
    const res = await fetch(`${API_URL}/members/slug/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(`Error ${res.status}`, res.status);
    return res.json() as Promise<MemberApiOut>;
  },
  me: () => request<MemberApiOut>('/members/me'),
  updateMe: (data: MemberSelfUpdate) =>
    request<MemberApiOut>('/members/me', { method: 'PATCH', body: JSON.stringify(data) }),
  uploadPhoto: async (file: File): Promise<MemberPhotoApiOut> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_URL}/members/photo`, {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
    }
    return res.json() as Promise<MemberPhotoApiOut>;
  },
};

export interface ResearchAxisApiOut {
  id: string;
  slug: string;
  title: string;
  short_title: string | null;
  description: string | null;
  keywords: string[];
  accent: string | null;
}

export const researchAxesApi = {
  list: () => request<ResearchAxisApiOut[]>('/research-axes'),
};

export interface PublicationAuthorApiOut {
  position: number;
  is_internal: boolean;
  member_id: string | null;
  member_slug: string | null;
  name: string;
  external_email: string | null;
  external_country: string | null;
  /** Institution of this author on this publication — data-collection/
   * filtering only, never shown on the public listing/detail page. */
  affiliation: string | null;
  /** Set only for internal authors added by the discovery job — 'orcid'
   * (exact match) or 'name' (name+institution search, lower confidence). */
  match_confidence: 'orcid' | 'name' | null;
}

export interface PublicationSourceApiOut {
  source_name: 'openalex' | 'crossref';
  source_url: string;
}

export interface PublicationApiOut {
  id: string;
  type: 'journal' | 'conference' | 'book_chapter' | 'preprint';
  slug: string | null;
  title: string;
  doi: string | null;
  publication_date: string | null;
  abstract: string | null;
  keywords: string[];
  featured: boolean;
  status: string;
  updated_at: string;
  pending_data: Record<string, unknown> | null;
  authors: PublicationAuthorApiOut[];
  sources: PublicationSourceApiOut[];
  journal_name: string | null;
  volume: string | null;
  impact_factor: number | null;
  quartile: string | null;
  indexation: string | null;
  journal_website: string | null;
  issn: string | null;
  conference_name: string | null;
  editors: string | null;
  publisher_link: string | null;
  edition: string | null;
  isbn_issn: string | null;
  classification: string | null;
  publisher: string | null;
  book_year: number | null;
  citation_count: number | null;
  scopus_eid: string | null;
  scopus_url: string | null;
  open_access_type: string | null;
  oa_url: string | null;
  issue: string | null;
  article_number: string | null;
  page_start: string | null;
  page_end: string | null;
  file_media_id: string | null;
  pdf_url: string | null;
  pdf_download_url: string | null;
  pdf_original_filename: string | null;
  pdf_size_bytes: number | null;
  pdf_page_count: number | null;
  cover_image_media_id: string | null;
  cover_image_url: string | null;
}

export interface PublicationAttachmentApiOut {
  file_media_id: string;
  cover_image_media_id: string | null;
  original_filename: string;
  size_bytes: number;
  page_count: number;
  suggested_title: string | null;
  suggested_authors: string[];
  pdf_url: string;
  cover_image_url: string | null;
}

export interface PublicationCoverImageApiOut {
  cover_image_media_id: string;
  cover_image_url: string;
}

/** Shared multipart POST — mirrors the inline pattern in uploadPhoto /
 * uploadAttachment. `body` is either a File (sent as `file`) or a
 * ready-made FormData. */
async function uploadRequest<T>(path: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_URL}${path}`, { method: 'POST', credentials: 'include', body: formData });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
  }
  return res.json() as Promise<T>;
}

export interface PublicationCountApiOut {
  confirmed: number;
  pending: number;
  total: number;
}

export const publicationsApi = {
  list: (params?: { memberId?: string; type?: string; year?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.memberId) qs.set('member_id', params.memberId);
    if (params?.type) qs.set('type', params.type);
    if (params?.year) qs.set('year', String(params.year));
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<PublicationApiOut[]>(`/publications${suffix}`);
  },
  /** Exact totals for the "N publications" counters — a bare COUNT, never
   * bounded by a list page size. Filters mirror `list`. */
  count: (params?: { memberId?: string; type?: string; year?: number }) => {
    const qs = new URLSearchParams();
    if (params?.memberId) qs.set('member_id', params.memberId);
    if (params?.type) qs.set('type', params.type);
    if (params?.year) qs.set('year', String(params.year));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<PublicationCountApiOut>(`/publications/count${suffix}`);
  },
  getBySlug: async (slug: string): Promise<PublicationApiOut | null> => {
    const res = await fetch(`${API_URL}/publications/slug/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(`Error ${res.status}`, res.status);
    return res.json() as Promise<PublicationApiOut>;
  },
  get: async (id: string): Promise<PublicationApiOut | null> => {
    const res = await fetch(`${API_URL}/publications/${id}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(`Error ${res.status}`, res.status);
    return res.json() as Promise<PublicationApiOut>;
  },
  listPending: () => request<PublicationApiOut[]>('/publications/pending'),
  mine: () => request<PublicationApiOut[]>('/publications/mine'),
  create: (data: Record<string, unknown>) =>
    request<PublicationApiOut>('/publications', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Record<string, unknown>) =>
    request<PublicationApiOut>(`/publications/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: string) => request<PublicationApiOut | null>(`/publications/${id}`, { method: 'DELETE' }),
  approve: (id: string) => request<PublicationApiOut | null>(`/publications/${id}/approve`, { method: 'POST' }),
  reject: (id: string) => request<PublicationApiOut | null>(`/publications/${id}/reject`, { method: 'POST' }),
  uploadAttachment: (file: File) =>
    uploadRequest<PublicationAttachmentApiOut>('/publications/attachments', file),
  uploadCoverImage: (file: File) =>
    uploadRequest<PublicationCoverImageApiOut>('/publications/cover-image', file),
  uploadCoverImageFromUrl: (url: string) =>
    request<PublicationCoverImageApiOut>('/publications/cover-image-from-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
};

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
  type: 'journal' | 'conference' | 'book_chapter' | 'preprint';
  title: string;
  publication_date: string | null;
}

export interface ProjectApiOut {
  id: string;
  slug: string | null;
  code: string | null;
  category: 'national' | 'bilateral' | 'multilateral' | 'international' | null;
  funding_program: string | null;
  title: string;
  summary: string | null;
  description: string | null;
  project_status: 'ongoing' | 'completed' | 'upcoming' | null;
  start_year: number | null;
  end_year: number | null;
  coordinator_member_id: string | null;
  coordinator_name: string | null;
  coordinator: ProjectMemberBriefApiOut | null;
  budget_share: string | null;
  funding: string | null;
  partners: string[];
  deliverables: ProjectDeliverableApiOut[];
  publications: LinkedPublicationApiOut[];
  axis_id: string | null;
  tags: string[];
  members: ProjectMemberBriefApiOut[];
  image_media_id: string | null;
  image_url: string | null;
  status: string;
}

export interface ProjectImageApiOut {
  image_media_id: string;
  image_url: string;
}

export interface ProjectListParams {
  status?: 'ongoing' | 'completed' | 'upcoming';
  axisId?: string;
  category?: string;
  memberId?: string;
  year?: number;
  search?: string;
}

export const projectsApi = {
  list: (params?: ProjectListParams) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.axisId) qs.set('axis_id', params.axisId);
    if (params?.category) qs.set('category', params.category);
    if (params?.memberId) qs.set('member_id', params.memberId);
    if (params?.year) qs.set('year', String(params.year));
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<ProjectApiOut[]>(`/projects${suffix}`);
  },
  getBySlug: async (slug: string): Promise<ProjectApiOut | null> => {
    const res = await fetch(`${API_URL}/projects/slug/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(`Error ${res.status}`, res.status);
    return res.json() as Promise<ProjectApiOut>;
  },
  linkPublication: (projectId: string, publicationId: string) =>
    request<ProjectApiOut>(`/projects/${projectId}/publications`, {
      method: 'POST',
      body: JSON.stringify({ publication_id: publicationId }),
    }),
  unlinkPublication: (projectId: string, publicationId: string) =>
    request<ProjectApiOut>(`/projects/${projectId}/publications/${publicationId}`, { method: 'DELETE' }),
  uploadImage: (file: File) => uploadRequest<ProjectImageApiOut>('/projects/image', file),
  uploadImageFromUrl: (url: string) =>
    request<ProjectImageApiOut>('/projects/image-from-url', { method: 'POST', body: JSON.stringify({ url }) }),
};

export interface NewsAttachmentApiOut {
  id: string;
  label: string | null;
  url: string;
  download_url: string;
  original_filename: string;
}

export type NewsCategoryApiOut =
  | 'phd_defense'
  | 'award'
  | 'open_opportunity'
  | 'seminar'
  | 'conference'
  | 'partnership'
  | 'general';

export interface NewsApiOut {
  id: string;
  slug: string | null;
  title: string;
  category: NewsCategoryApiOut;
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
  status: string;
}

export const newsApi = {
  list: () => request<NewsApiOut[]>('/news'),
  getBySlug: async (slug: string): Promise<NewsApiOut | null> => {
    const res = await fetch(`${API_URL}/news/slug/${encodeURIComponent(slug)}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(`Error ${res.status}`, res.status);
    return res.json() as Promise<NewsApiOut>;
  },
};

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

export interface OpportunityFormFieldApiOut {
  id: string;
  label: string;
  type: OpportunityFieldType;
  required: boolean;
  options: string[];
  fixed: boolean;
}

export interface OpportunityApiOut {
  id: string;
  title: string;
  opportunity_type: 'phd' | 'postdoc' | 'internship' | 'job';
  deadline: string | null;
  description: string;
  open_status: 'open' | 'closed';
  application_form: OpportunityFormFieldApiOut[];
  status: string;
  created_at: string;
}

export interface PartnerInstitutionApiOut {
  id: string;
  name: string;
  logo_media_id: string | null;
  logo_url: string | null;
  website_url: string | null;
  partner_description: string | null;
  partnership_description: string | null;
  social_links: Record<string, string>;
  status: string;
}

export const partnersApi = {
  list: () => request<PartnerInstitutionApiOut[]>('/partners'),
  get: async (id: string): Promise<PartnerInstitutionApiOut | null> => {
    const res = await fetch(`${API_URL}/partners/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(`Error ${res.status}`, res.status);
    return res.json() as Promise<PartnerInstitutionApiOut>;
  },
};

export const opportunitiesApi = {
  list: () => request<OpportunityApiOut[]>('/opportunities'),
  apply: async (opportunityId: string, formData: FormData): Promise<{ message: string }> => {
    const res = await fetch(`${API_URL}/opportunities/${opportunityId}/apply`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(body?.detail ?? `Error ${res.status}`, res.status);
    }
    return res.json() as Promise<{ message: string }>;
  },
};

export interface RagSearchResultApiOut {
  source_type: 'member' | 'publication' | 'project' | 'news';
  source_id: string;
  content: string;
  metadata: { title?: string; url?: string; year?: number; doi?: string };
  similarity: number;
}

export interface ChatQueryLogPayload {
  session_id?: string | null;
  question: string;
  lang?: string | null;
  route_taken: string;
  answered_by: string;
  fallback_reason?: string;
  top_similarity?: number;
  results_count: number;
  retrieved: { source_type: string; title?: string; url?: string; similarity: number }[];
  result_links: { label: string; href: string }[];
  answer_chars: number;
  total_ms?: number;
  retrieval_ms?: number;
  generation_ms?: number;
  error?: string;
}

export const ragApi = {
  search: (query: string, limit = 5) =>
    request<RagSearchResultApiOut[]>(`/rag/search?q=${encodeURIComponent(query)}&limit=${limit}`),
  // Best-effort telemetry (see lib/chat/log.ts) — the caller ignores the result.
  logQuery: (payload: ChatQueryLogPayload) =>
    request<{ logged: boolean }>(`/rag/query-log`, { method: 'POST', body: JSON.stringify(payload) }),
};

export interface NewsletterSubscribeResponse {
  status: 'subscribed' | 'already_subscribed';
  message: string;
}

export const newsletterApi = {
  subscribe: (email: string, website = '') =>
    request<NewsletterSubscribeResponse>('/newsletter/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email, website }),
    }),
  unsubscribe: (token: string) =>
    request<{ message: string }>('/newsletter/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
};

export interface ContactMessagePayload {
  name: string;
  email: string;
  subject?: string;
  message: string;
  /** Honeypot — always sent empty by the real form. */
  website?: string;
}

export const contactApi = {
  send: (payload: ContactMessagePayload) =>
    request<{ message: string }>('/contact', { method: 'POST', body: JSON.stringify(payload) }),
};
