/** Shared "which platform entity is this question about?" resolvers, used by
 * both the structured publication shortcuts (publicationsIntent.ts) and the
 * describe/summarise path (describeIntent.ts).
 *
 * All of these are name/title matchers over the real API list endpoints — no
 * embeddings. They return the single best match (or an ambiguity report for
 * members, where a bare surname can legitimately hit two people), and `null`
 * when nothing matches so the caller can fall through to semantic RAG. */

import {
  membersApi,
  newsApi,
  projectsApi,
  publicationsApi,
  type MemberApiOut,
  type NewsApiOut,
  type ProjectApiOut,
  type PublicationApiOut,
} from "@/lib/api";

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function includesWord(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return new RegExp(`\\b${escapeRegExp(needle)}\\b`, "i").test(haystack);
}

// Words too generic to identify a title by — a title match that rests only on
// these is not a real match. Also covers the request/summary verbs a visitor
// wraps the title in ("give me a summary of …"), so those don't count toward
// the "enough distinctive words" gate.
const TITLE_STOPWORDS = new Set([
  "the", "a", "an", "of", "on", "in", "at", "for", "with", "and", "or", "to",
  "from", "by", "using", "based", "via", "toward", "towards", "into", "over",
  "under", "new", "novel", "approach", "study", "analysis", "model", "system",
  "systems", "method", "methods", "framework", "case", "survey", "review",
  "paper", "article", "les", "des", "une", "aux", "sur", "pour", "avec", "dans",
  "par", "vers", "est",
  // request / summary phrasing
  "give", "want", "tell", "show", "list", "please", "thanks", "could", "would",
  "summary", "summarise", "summarize", "resume", "resumes", "describe",
  "description", "about", "more", "them", "this", "that", "these", "those",
  "their", "his", "her", "its", "learn", "know", "explain", "overview",
]);

function significantWords(title: string): string[] {
  return Array.from(
    new Set(
      normalize(title)
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !TITLE_STOPWORDS.has(w)),
    ),
  );
}

/** Does `text` name the thing titled `title`? A verbatim (or near-verbatim)
 * title match always wins; failing that, the title must share enough of its
 * *distinctive* words with the text — by absolute count, not just ratio, so a
 * generic three-word title ("QoS for cognitive radio networks") can't
 * out-score the full title a question actually quotes. */
export function titleMentioned(text: string, title: string): { hit: boolean; score: number } {
  const nText = normalize(text).replace(/\s+/g, " ");
  const nTitle = normalize(title).replace(/\s+/g, " ").trim();

  // Whole title quoted in the question (the common case for "summarise <title>").
  if (nTitle.length >= 20 && nText.includes(nTitle)) return { hit: true, score: 1000 + nTitle.length };
  // Or the question is a shortened form of the title and all of its
  // distinctive words are in that title.
  const textWords = significantWords(text);
  if (
    nText.length >= 25 &&
    nTitle.includes(nText) &&
    textWords.length >= 4 &&
    textWords.every((w) => includesWord(nTitle, w))
  ) {
    return { hit: true, score: 900 + nText.length };
  }

  const words = significantWords(title);
  if (words.length < 4) return { hit: false, score: 0 };
  const present = words.filter((w) => includesWord(nText, w)).length;
  // A strong majority of the title's distinctive words, and at least 4 of
  // them — enough to be confident it's *this* paper, not a topic neighbour.
  const hit = present >= Math.max(4, Math.ceil(words.length * 0.7));
  // Absolute count dominates; ratio only breaks ties between equal counts.
  return { hit, score: hit ? present + present / words.length : 0 };
}

function bestByTitle<T>(text: string, items: T[], getTitle: (i: T) => string): T | null {
  let best: T | null = null;
  let bestScore = 0;
  for (const item of items) {
    const { hit, score } = titleMentioned(text, getTitle(item));
    if (hit && score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}

export type MemberMatch = { member: MemberApiOut } | { ambiguous: MemberApiOut[] };

/** The lab member a query most specifically names, if any — a full-name match
 * always beats a bare first/last name, and a real tie between two different
 * members is reported rather than guessed. (Was findAuthorInQuery in
 * publicationsIntent.ts.) */
export async function findMemberInText(text: string): Promise<MemberMatch | null> {
  const nText = normalize(text);
  const members = await membersApi.list();

  let bestScore = 0;
  let bestMatches: MemberApiOut[] = [];

  for (const m of members) {
    const full = normalize(`${m.first_name} ${m.last_name}`);
    const last = normalize(m.last_name);
    const first = normalize(m.first_name);

    let score = 0;
    if (full.length >= 3 && includesWord(nText, full)) score = full.length + 100;
    else if (last.length >= 3 && includesWord(nText, last)) score = last.length;
    else if (first.length >= 3 && includesWord(nText, first)) score = first.length * 0.5;

    if (score > bestScore) {
      bestScore = score;
      bestMatches = [m];
    } else if (score > 0 && score === bestScore) {
      bestMatches.push(m);
    }
  }

  if (bestMatches.length === 0) return null;
  if (bestMatches.length > 1) return { ambiguous: bestMatches };
  return { member: bestMatches[0] };
}

export async function findPublicationInText(text: string): Promise<PublicationApiOut | null> {
  // Only worth the ~900-row fetch if the text carries enough distinctive
  // (non-boilerplate) words to plausibly be quoting a title.
  if (significantWords(text).length < 3) return null;
  const all = await publicationsApi.list({ limit: 10000 });
  return bestByTitle(text, all, (p) => p.title);
}

export async function findProjectInText(text: string): Promise<ProjectApiOut | null> {
  const all = await projectsApi.list();
  return bestByTitle(text, all, (p) => p.title);
}

export async function findNewsInText(text: string): Promise<NewsApiOut | null> {
  const all = await newsApi.list();
  return bestByTitle(text, all, (n) => n.title);
}
