import type {
  MemberApiOut,
  NewsApiOut,
  OpportunityApiOut,
  PartnerInstitutionApiOut,
  ProjectApiOut,
  ProjectMemberBriefApiOut,
  PublicationApiOut,
} from './api';
import type {
  Member,
  NewsItem,
  Opportunity,
  PartnerInstitution,
  Project,
  ProjectMemberBrief,
  Publication,
} from './data/types';

export function toDisplayMember(m: MemberApiOut): Member {
  return {
    id: m.id,
    slug: m.slug ?? m.id,
    name: `${m.first_name} ${m.last_name}`.trim(),
    title: m.title ?? m.grade ?? '',
    category: m.category,
    status: m.member_status,
    bio: m.bio ?? '',
    researchInterests: m.research_interests,
    photoUrl: m.photo_url ?? undefined,
    photoPositionX: m.photo_position_x ?? 50,
    photoPositionY: m.photo_position_y ?? 50,
    photoZoom: m.photo_zoom ?? 1,
    axisIds: m.axis_ids,
    email: m.email,
    joinedYear: m.joined_year,
    birthDate: m.birth_date,
    deathDate: m.death_date,
    googleScholar: m.google_scholar_url ?? undefined,
    linkedin: m.linkedin_url ?? undefined,
    orcid: m.orcid ?? undefined,
    socialLinks: m.social_links ?? {},
    scopusAuthorId: m.scopus_author_id ?? undefined,
    scopusDocumentCount: m.scopus_document_count ?? undefined,
    thesisTitle: m.thesis_title ?? undefined,
    thesisDirectorName: m.thesis_director_name ?? undefined,
    thesisCoDirectorName: m.thesis_co_director_name ?? undefined,
    thesisFirstEnrollmentYear: m.thesis_first_enrollment_year ?? undefined,
    thesisIsCotutelle: m.thesis_is_cotutelle,
    thesisDefenseDate: m.thesis_defense_date ?? undefined,
  };
}

/** venue = journal name for journal articles, conference name for conference
 * papers, publisher for book chapters; preprints have no venue. */
export function toDisplayPublication(p: PublicationApiOut): Publication {
  const venue =
    p.type === 'journal' ? p.journal_name : p.type === 'conference' ? p.conference_name : p.publisher;
  return {
    id: p.id,
    slug: p.slug ?? p.id,
    title: p.title,
    authors: p.authors.map((a) => a.name),
    authorEntries: p.authors.map((a) => ({ name: a.name, isLabMember: a.member_id != null, memberSlug: a.member_slug })),
    venue: venue ?? '',
    year: p.publication_date ? new Date(p.publication_date).getFullYear() : null,
    date: p.publication_date,
    updatedAt: p.updated_at,
    type: p.type,
    abstract: p.abstract ?? '',
    keywords: p.keywords,
    doi: p.doi ?? undefined,
    classification: p.quartile ?? p.classification ?? undefined,
    axisId: null,
    featured: p.featured,
    citationCount: p.citation_count ?? undefined,
    scopusUrl: p.scopus_url ?? undefined,
    publisherLink: p.publisher_link ?? undefined,
    openAccessType: p.open_access_type ?? undefined,
    oaUrl: p.oa_url ?? undefined,
    pdfUrl: p.pdf_url ?? undefined,
    pdfDownloadUrl: p.pdf_download_url ?? undefined,
    pdfOriginalFilename: p.pdf_original_filename ?? undefined,
    pdfSizeBytes: p.pdf_size_bytes ?? undefined,
    pdfPageCount: p.pdf_page_count ?? undefined,
    coverImageUrl: p.cover_image_url ?? undefined,
    sources: p.sources.map((s) => ({ name: s.source_name, url: s.source_url })),
  };
}

const SOURCE_LABELS: Record<string, string> = {
  openalex: 'OpenAlex',
  crossref: 'Crossref',
};

export function sourceLabel(name: string): string {
  return SOURCE_LABELS[name] ?? name;
}

// Friendly names for hosts a publication's open-access/publisher/DOI link
// commonly resolves to — so the detail page's "Also available on" list names
// actual platforms (IEEE Xplore, ResearchGate, ...) rather than a generic
// "publisher link" placeholder.
const KNOWN_PLATFORM_HOSTS: Record<string, string> = {
  'doi.org': 'DOI',
  'scopus.com': 'Scopus',
  'openalex.org': 'OpenAlex',
  'crossref.org': 'Crossref',
  'ieeexplore.ieee.org': 'IEEE Xplore',
  'sciencedirect.com': 'ScienceDirect',
  'springer.com': 'Springer',
  'springerlink.com': 'Springer',
  'mdpi.com': 'MDPI',
  'researchgate.net': 'ResearchGate',
  'arxiv.org': 'arXiv',
  'hal.science': 'HAL',
  'archives-ouvertes.fr': 'HAL',
  'semanticscholar.org': 'Semantic Scholar',
  'academia.edu': 'Academia.edu',
  'tandfonline.com': 'Taylor & Francis',
  'wiley.com': 'Wiley',
  'acm.org': 'ACM Digital Library',
  'nature.com': 'Nature',
  'elsevier.com': 'Elsevier',
  'core.ac.uk': 'CORE',
  'ssrn.com': 'SSRN',
  'biorxiv.org': 'bioRxiv',
  'medrxiv.org': 'medRxiv',
  'zenodo.org': 'Zenodo',
  'researchsquare.com': 'Research Square',
  'iopscience.iop.org': 'IOPscience',
  'jstor.org': 'JSTOR',
  'osf.io': 'OSF',
  'preprints.org': 'Preprints.org',
};

const GENERIC_HOST_WORDS = new Set(['com', 'org', 'net', 'edu', 'co', 'uk', 'io']);

/** Best-effort platform name for an external link (oa_url, publisher_link,
 * DOI, Scopus, ...) derived from its hostname — falls back to title-casing
 * the domain's main label when the host isn't one we recognise. */
export function platformNameFromUrl(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'External link';
  }

  const known = Object.keys(KNOWN_PLATFORM_HOSTS).find((h) => host === h || host.endsWith(`.${h}`));
  if (known) return KNOWN_PLATFORM_HOSTS[known];

  const parts = host.split('.').filter((part) => !GENERIC_HOST_WORDS.has(part));
  const core = parts[parts.length - 1] ?? host;
  return core
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function toMemberBrief(m: ProjectMemberBriefApiOut): ProjectMemberBrief {
  return { id: m.id, slug: m.slug, name: `${m.first_name} ${m.last_name}`.trim() };
}

/** Real project/event data doesn't have everything the mock model assumed
 * (research axis link, partner list...) — those stay empty/null honestly. */
export function toDisplayProject(p: ProjectApiOut): Project {
  return {
    id: p.id,
    slug: p.slug ?? p.id,
    title: p.title,
    summary: p.summary ?? p.description ?? '',
    description: p.description ?? p.summary ?? '',
    status: p.project_status,
    category: (p.category as Project['category']) ?? null,
    startYear: p.start_year,
    endYear: p.end_year ?? undefined,
    funding: p.funding ?? undefined,
    fundingProgram: p.funding_program ?? undefined,
    partners: p.partners,
    deliverables: p.deliverables.map((d) => ({
      id: d.id,
      title: d.title,
      docType: d.doc_type,
      url: d.url,
      downloadUrl: d.download_url,
      originalFilename: d.original_filename,
      createdAt: d.created_at,
    })),
    publications: p.publications.map((pub) => ({
      id: pub.id,
      slug: pub.slug,
      type: pub.type,
      title: pub.title,
      year: pub.publication_date ? new Date(pub.publication_date).getFullYear() : null,
    })),
    owner: p.coordinator ? `${p.coordinator.first_name} ${p.coordinator.last_name}`.trim() : (p.coordinator_name ?? ''),
    ownerSlug: p.coordinator?.slug ?? null,
    axisId: p.axis_id,
    tags: p.tags,
    image: p.image_url ?? undefined,
    members: p.members.map(toMemberBrief),
  };
}

export function toDisplayOpportunity(p: OpportunityApiOut): Opportunity {
  return {
    id: p.id,
    title: p.title,
    type: p.opportunity_type,
    deadline: p.deadline ?? undefined,
    description: p.description,
    status: p.open_status,
    applicationForm: p.application_form,
    createdAt: p.created_at,
  };
}

export function toDisplayPartner(p: PartnerInstitutionApiOut): PartnerInstitution {
  return {
    id: p.id,
    name: p.name,
    logoUrl: p.logo_url,
    websiteUrl: p.website_url,
    partnerDescription: p.partner_description,
    partnershipDescription: p.partnership_description,
    socialLinks: p.social_links,
  };
}

export function toDisplayNews(n: NewsApiOut): NewsItem {
  return {
    id: n.id,
    slug: n.slug ?? n.id,
    title: n.title,
    category: n.category,
    date: n.news_date,
    endDate: n.end_date ?? undefined,
    excerpt: n.excerpt ?? '',
    content: n.content ?? '',
    tags: n.tags,
    imageUrl: n.image_url ?? undefined,
    documentUrl: n.document_download_url ?? n.document_url ?? undefined,
    documentOriginalFilename: n.document_original_filename ?? undefined,
    attachments: n.attachments.map((a) => ({
      id: a.id,
      label: a.label,
      url: a.url,
      downloadUrl: a.download_url,
      originalFilename: a.original_filename,
    })),
    sourceUrl: n.source_url ?? undefined,
    sourceName: n.source_name ?? undefined,
    members: n.members.map(toMemberBrief),
  };
}
