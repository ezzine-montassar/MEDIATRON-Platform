/** Structured (non-semantic) shortcuts for the two publication questions the
 * RAG path can't answer completely: "all publications of <member>" and
 * "publications about <topic>". The semantic path is a top-K similarity
 * guess — fine for "what's this lab about" style questions, but wrong for
 * anything that expects an exhaustive, correct list. These functions answer
 * straight from the DB instead, so the count and links are always complete.
 * Each returns null when it doesn't recognize the question, so the caller can
 * fall through to the semantic RAG path. */

import { publicationsApi, type PublicationApiOut } from '@/lib/api';
import { findMemberInText, includesWord, normalize } from './entities';
import type { ChatReply } from './reply';

// Gates both structured paths below so they only fire on genuinely
// publication-shaped questions — "who is Nourhene Mabrouk" should still go
// through the normal member-profile RAG path, not this one.
const PUBLICATION_WORDS = /\b(publications?|papers?|articles?|publish(?:ed|es|ing)?|authored|wrote|written)\b/i;

const STOPWORDS = new Set([
  // English function/question words
  'the', 'a', 'an', 'of', 'on', 'in', 'at', 'for', 'with', 'and', 'or', 'all',
  'about', 'is', 'are', 'was', 'were', 'to', 'me', 'my', 'i', 'want', 'give',
  'show', 'find', 'list', 'related', 'that', 'this', 'these', 'those', 'has',
  'have', 'had', 'do', 'does', 'did', 'please', 'can', 'you', 'your', 'get',
  'by', 'from', 'where', 'what', 'which', 'who', 'whom', 'when', 'how', 'why',
  'there', 'here', 'any', 'some', 'our', 'lab', 'mediatron', 'don', 'doesn',
  'work', 'works', 'research', 'tell', 'more', 'them', 'their', 'his', 'her',
  'summarize', 'summarise', 'summary', 'describe', 'resume', 'resumes', 'learn',
  'publications', 'publication', 'papers', 'paper', 'articles', 'article',
  // French equivalents
  'les', 'des', 'la', 'le', 'de', 'du', 'sur', 'tous', 'toutes', 'je', 'veux',
  'ce', 'cette', 'ces', 'un', 'une', 'et', 'ou', 'pour', 'avec', 'dans', 'tout',
  'montre', 'montrer', 'liste', 'recherche', 'travaux', 'peux', 'tu', 'moi',
]);

/** Query words with stopwords + the resource nouns stripped — the raw
 * fallback keyword set for topic matching. Exported for listingIntent.ts. */
export function extractTopicKeywords(query: string): string[] {
  const normalized = normalize(query).replace(/[^a-z0-9\s]/g, ' ');
  return Array.from(new Set(normalized.split(/\s+/).filter((w) => w.length >= 2 && !STOPWORDS.has(w))));
}

function publicationLabel(p: PublicationApiOut): string {
  const year = p.publication_date ? new Date(p.publication_date).getFullYear() : null;
  return year ? `${p.title} (${year})` : p.title;
}

function publicationHref(p: PublicationApiOut): string {
  return `/publications/${p.slug ?? p.id}`;
}

function sortByDateDesc(pubs: PublicationApiOut[]): PublicationApiOut[] {
  return [...pubs].sort((a, b) => (b.publication_date ?? '').localeCompare(a.publication_date ?? ''));
}

// Chat bubbles aren't meant to hold a member's entire 80+-item bibliography —
// cap the inline list and point to the real (paginated, searchable) page for
// the rest, same as every other RAG reply already links out to a real page.
const MAX_LINKS = 20;

/** "All publications of/by <member>" — answered from the DB directly, so it
 * covers every one of their publications, not a top-5 semantic guess.
 *
 * `opts.contextText` is recent conversation text: when the current question
 * names no member ("and all her papers?"), the member is looked up there
 * instead, so follow-ups keep working. */
export async function tryAuthorPublicationsReply(
  query: string,
  opts?: { contextText?: string },
): Promise<ChatReply | null> {
  if (!PUBLICATION_WORDS.test(query)) return null;
  const found =
    (await findMemberInText(query)) ??
    (opts?.contextText ? await findMemberInText(opts.contextText) : null);
  if (!found) return null;

  if ('ambiguous' in found) {
    const names = found.ambiguous.map((m) => `${m.first_name} ${m.last_name}`).join(', ');
    return {
      answer: `A few members match that name — did you mean ${names}? Try asking again with their full name.`,
      results: found.ambiguous.map((m) => ({
        label: `${m.first_name} ${m.last_name}`,
        href: `/members/${m.slug ?? m.id}`,
      })),
    };
  }

  const { member } = found;
  const name = `${member.first_name} ${member.last_name}`;
  const pubs = sortByDateDesc(await publicationsApi.list({ memberId: member.id, limit: 10000 }));

  if (pubs.length === 0) {
    return {
      answer: `${name} doesn't have any publications listed on the site yet.`,
      action: { label: `View ${name}'s profile`, href: `/members/${member.slug ?? member.id}` },
    };
  }

  const shown = pubs.slice(0, MAX_LINKS);
  const answer =
    pubs.length > MAX_LINKS
      ? `${name} has ${pubs.length} publications on the site — here are the ${MAX_LINKS} most recent:`
      : `${name} has ${pubs.length} publication${pubs.length > 1 ? 's' : ''} on the site:`;

  return {
    answer,
    results: shown.map((p) => ({ label: publicationLabel(p), href: publicationHref(p) })),
    action: { label: `View all on ${name}'s profile`, href: `/members/${member.slug ?? member.id}` },
  };
}

/** "Publications about <topic>" — a direct match against each publication's
 * title, keywords and abstract, so every real match is included rather than
 * whichever handful rank highest by embedding similarity. Returns null (not
 * an empty reply) when no topic word survives stopword-stripping or nothing
 * matches, so the caller can still try the semantic RAG path for topics
 * phrased in a way that doesn't literally appear in the text. */
export async function tryTopicPublicationsReply(query: string): Promise<ChatReply | null> {
  if (!PUBLICATION_WORDS.test(query)) return null;
  const keywords = extractTopicKeywords(query);
  if (keywords.length === 0) return null;

  const all = await publicationsApi.list({ limit: 10000 });
  const matches = all.filter((p) => {
    const haystack = normalize([p.title, ...(p.keywords ?? []), p.abstract ?? ''].join(' '));
    return keywords.some((k) => includesWord(haystack, k));
  });
  if (matches.length === 0) return null;

  const sorted = sortByDateDesc(matches);
  const shown = sorted.slice(0, MAX_LINKS);
  const topicLabel = keywords.join(', ');
  const answer =
    matches.length > MAX_LINKS
      ? `I found ${matches.length} publications matching "${topicLabel}" — here are the ${MAX_LINKS} most recent:`
      : `I found ${matches.length} publication${matches.length > 1 ? 's' : ''} matching "${topicLabel}":`;

  return {
    answer,
    results: shown.map((p) => ({ label: publicationLabel(p), href: publicationHref(p) })),
    action: { label: 'Browse all publications', href: '/publications' },
  };
}
