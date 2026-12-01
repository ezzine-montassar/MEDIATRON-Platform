/** "Summarise / describe <one thing>" — the path behind questions like
 * "tell me more about this paper", "give me a summary of her publications",
 * "what is the FooBar project about", "describe Ahmed Ben Salah".
 *
 * The semantic RAG path can only ever feed the LLM a few truncated search
 * chunks; these questions are about ONE known entity, so this path resolves
 * that entity (from the question, or from what the conversation was just
 * talking about) and summarises its FULL database record — the real abstract,
 * the real bio, the real project description. When there's genuinely nothing
 * to summarise (an imported publication with no abstract) it falls back to
 * the metadata sentence and says so, rather than making something up.
 *
 * Returns null whenever it can't confidently identify a single entity, so the
 * caller falls through to the structured publication shortcuts and then the
 * semantic RAG path. */

import { publicationsApi, type MemberApiOut, type NewsApiOut, type ProjectApiOut, type PublicationApiOut } from "@/lib/api";
import { toDisplayPublication } from "@/lib/adapters";
import { publicationSummary } from "@/lib/publicationSummary";
import { chatConfig } from "./config";
import { findMemberInText, findNewsInText, findProjectInText, findPublicationInText } from "./entities";
import { ollamaChat } from "./ollama";
import type { ChatReply } from "./reply";

const DESCRIBE_SYSTEM_PROMPT = `You are the MEDIATRON research lab's website assistant.

You will be given the real database record for ONE item (a publication, a researcher, a project, or a news item). Write a short, plain-language summary of it for a website visitor.

Rules:
- Use ONLY the details provided. Never add facts, names, numbers, or claims that aren't in the text.
- Keep it to 3-5 sentences. Define any heavy jargon in a few words.
- Write it as a natural summary, not a list and not a copy of the text.
- If the provided text is only an auto-generated sentence from metadata (it will say so), keep your summary to what's there and don't pad it.`;

const TYPE_NOUN: Record<string, string> = {
  journal: "journal article",
  conference: "conference paper",
  book_chapter: "book chapter",
  preprint: "preprint",
};

const DESCRIBE_TRIGGERS: RegExp[] = [
  /\bsummar(?:y|ies|ise|ize|ising|izing|isation|ization)\b/i,
  /\br[ée]sum[ée]s?\b/i,
  /\bdescribe\b/i,
  /\bdescription\b/i,
  /\btell me (?:more )?about\b/i,
  /\b(?:learn|read|know|hear|find out) more about\b/i,
  /\bmore (?:info|information|details?|about|on)\b/i,
  /\b(?:an )?overview of\b/i,
  /\bexplain\b/i,
  /\bwhat(?:'s| is| are)\b.+\babout\b/i,
  /\bwho(?:'s| is| are)\b/i,
  /\bpr[ée]sent(?:e|er|ez)\b/i,
  /\bparle[- ]?moi de\b/i,
  /\bc'est quoi\b/i,
  /\ben savoir plus\b/i,
];

const PUBLICATION_WORDS =
  /\b(publications?|papers?|articles?|work|works|research output|bibliography|writings?)\b/i;

export function isDescribeQuery(q: string): boolean {
  return DESCRIBE_TRIGGERS.some((re) => re.test(q));
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const dot = cut.lastIndexOf(". ");
  return (dot > max * 0.6 ? cut.slice(0, dot + 1) : cut.trimEnd()) + " […]";
}

// llama3.2:3b habitually opens with "Here's a summary in 3 sentences:" or a
// bare "Summary:" label before the actual answer — drop that opener. Anchored
// to a summary-ish keyword so it doesn't eat a genuine "Here's why: …" line.
const PREAMBLE_RE =
  /^\s*(?:(?:here(?:'s| is)|sure[,!]?|okay[,!]?|below(?: is)?|the following is)[^\n:]*\b(?:summary|profile|overview|answer|response|breakdown|rundown|sentences?)\b[^\n:]*|summary|profile|overview)\s*[:\-–]\s*(?:\n+|(?=\S))/i;

export function stripPreamble(answer: string): string {
  const cleaned = answer.replace(PREAMBLE_RE, "").trim();
  return cleaned.length > 0 ? cleaned : answer.trim();
}

async function summarise(userPrompt: string): Promise<string> {
  const raw = await ollamaChat(
    [
      { role: "system", content: DESCRIBE_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    { numPredict: chatConfig.describe.numPredict },
  );
  return stripPreamble(raw);
}

function pubYear(p: PublicationApiOut): number | null {
  return p.publication_date ? new Date(p.publication_date).getFullYear() : null;
}

function pubVenue(p: PublicationApiOut): string | null {
  return p.type === "journal" ? p.journal_name : p.type === "conference" ? p.conference_name : p.publisher;
}

function pubLabel(p: PublicationApiOut): string {
  const y = pubYear(p);
  return y ? `${p.title} (${y})` : p.title;
}

function pubHref(p: PublicationApiOut): string {
  return `/publications/${p.slug ?? p.id}`;
}

function sortByDateDesc<T extends { publication_date: string | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.publication_date ?? "").localeCompare(a.publication_date ?? ""));
}

function ambiguityReply(members: MemberApiOut[]): ChatReply {
  const names = members.map((m) => `${m.first_name} ${m.last_name}`).join(", ");
  return {
    answer: `A few members match that name — did you mean ${names}? Ask again with the full name.`,
    results: members.map((m) => ({
      label: `${m.first_name} ${m.last_name}`,
      href: `/members/${m.slug ?? m.id}`,
    })),
  };
}

// --- per-entity summarisers --------------------------------------------------

async function describePublication(p: PublicationApiOut): Promise<ChatReply> {
  const action = { label: "Open this publication", href: pubHref(p) };
  const venue = pubVenue(p);
  const year = pubYear(p);
  const authors = p.authors.map((a) => a.name).filter(Boolean);
  const abstract = p.abstract?.trim();

  if (abstract) {
    try {
      const answer = await summarise(
        `Summarise this ${TYPE_NOUN[p.type] ?? "publication"} in 3-4 plain-language sentences.\n\n` +
          `Title: ${p.title}\n` +
          (venue ? `Venue: ${venue}${year ? ` (${year})` : ""}\n` : "") +
          (authors.length ? `Authors: ${authors.join(", ")}\n` : "") +
          `\nAbstract:\n${clip(abstract, chatConfig.describe.sourceMaxChars)}`,
      );
      return { answer, action };
    } catch {
      // LLM down — fall through to the metadata sentence
    }
  }

  const summary = publicationSummary(toDisplayPublication(p));
  return {
    answer: summary.generated
      ? `There's no abstract on record for "${p.title}", but from the details: ${summary.text}`
      : summary.text,
    action,
  };
}

async function describeProject(pr: ProjectApiOut): Promise<ChatReply> {
  const action = { label: "Open this project", href: `/projects/${pr.slug ?? pr.id}` };
  const body = [pr.summary, pr.description].filter((s) => s && s.trim()).join("\n\n").trim();
  if (!body) {
    return { answer: `"${pr.title}" is on the Projects page, but there's no description on record yet.`, action };
  }
  try {
    const answer = await summarise(
      `Summarise this research project in 2-4 plain-language sentences.\n\n` +
        `Title: ${pr.title}\n` +
        (pr.project_status ? `Status: ${pr.project_status}\n` : "") +
        `\n${clip(body, chatConfig.describe.sourceMaxChars)}`,
    );
    return { answer, action };
  } catch {
    return { answer: (pr.summary?.trim() || clip(pr.description ?? "", 400)), action };
  }
}

async function describeNews(n: NewsApiOut): Promise<ChatReply> {
  const action = { label: "Read this news item", href: `/events/${n.slug ?? n.id}` };
  const body = [n.excerpt, n.content].filter((s) => s && s.trim()).join("\n\n").trim();
  if (!body) {
    return { answer: `"${n.title}" is on the News page — no summary text is on record for it.`, action };
  }
  try {
    const answer = await summarise(
      `Summarise this lab news item in 2-3 plain-language sentences.\n\n` +
        `Title: ${n.title}\n\n${clip(body, chatConfig.describe.sourceMaxChars)}`,
    );
    return { answer, action };
  } catch {
    return { answer: (n.excerpt?.trim() || clip(n.content ?? "", 400)), action };
  }
}

async function describeMember(m: MemberApiOut): Promise<ChatReply> {
  const name = `${m.first_name} ${m.last_name}`;
  const href = `/members/${m.slug ?? m.id}`;
  const action = { label: `View ${name}'s profile`, href };

  const pubs = sortByDateDesc(await publicationsApi.list({ memberId: m.id, limit: 10000 }));
  const recentTitles = pubs.slice(0, 3).map((p) => p.title);
  const interests = m.research_interests ?? [];
  const bio = m.bio?.trim();

  if (bio) {
    try {
      const answer = await summarise(
        `Write a 3-4 sentence profile of this researcher for the lab website.\n\n` +
          `Name: ${name}\n` +
          ([m.grade, m.institution].filter(Boolean).length
            ? `Role: ${[m.grade, m.institution].filter(Boolean).join(", ")}\n`
            : "") +
          (interests.length ? `Research interests: ${interests.join(", ")}\n` : "") +
          (pubs.length
            ? `Publications on the site: ${pubs.length}` +
              (recentTitles.length ? ` (recent: ${recentTitles.join("; ")})` : "") +
              "\n"
            : "") +
          `\nBio:\n${clip(bio, chatConfig.describe.sourceMaxChars)}`,
      );
      return { answer, action };
    } catch {
      // LLM down — fall through to the synthesised profile
    }
  }

  const parts: string[] = [];
  parts.push(
    `${name} is a researcher at ${m.institution ?? "MEDIATRON"}` +
      (m.grade ? ` (${m.grade})` : "") +
      ".",
  );
  if (interests.length) parts.push(`Their research interests include ${interests.slice(0, 6).join(", ")}.`);
  if (pubs.length) {
    parts.push(
      `They have ${pubs.length} publication${pubs.length > 1 ? "s" : ""} listed on the site` +
        (recentTitles.length ? `, including "${recentTitles[0]}".` : "."),
    );
  }
  if (!bio && !interests.length && !pubs.length) {
    parts.push("There's no bio on record yet — their profile page has contact details and any listed work.");
  }
  return {
    answer: parts.join(" "),
    action,
    results: pubs.slice(0, 5).map((p) => ({ label: pubLabel(p), href: pubHref(p) })),
  };
}

/** "Summarise her publications" / "give me resumés of his papers" — a member
 * (named here or earlier in the chat) plus a publication word. Produces a
 * themes paragraph from their recent work; never a hallucinated abstract. */
async function describeMemberPublications(m: MemberApiOut): Promise<ChatReply> {
  const name = `${m.first_name} ${m.last_name}`;
  const href = `/members/${m.slug ?? m.id}`;
  const pubs = sortByDateDesc(await publicationsApi.list({ memberId: m.id, limit: 10000 }));

  if (pubs.length === 0) {
    return {
      answer: `${name} doesn't have any publications listed on the site yet.`,
      action: { label: `View ${name}'s profile`, href },
    };
  }

  const top = pubs.slice(0, chatConfig.describe.memberPublications);
  const perPaper = top.map((p) => {
    const s = publicationSummary(toDisplayPublication(p));
    const y = pubYear(p);
    return `${p.title}${y ? ` (${y})` : ""}: ${clip(s.text, 320)}`;
  });

  try {
    const answer = await summarise(
      `Here are ${name}'s ${top.length} most recent publications, each with its abstract or a ` +
        `metadata summary. In 3-4 sentences, describe the main themes of their research. ` +
        `Don't list the papers back — just the themes.\n\n${perPaper.join("\n\n")}`,
    );
    return {
      answer,
      results: top.map((p) => ({ label: pubLabel(p), href: pubHref(p) })),
      action: { label: `View all on ${name}'s profile`, href },
    };
  } catch {
    // LLM down — the per-paper summaries are still genuinely useful and carry
    // no hallucination risk, so hand those over directly.
    return {
      answer: `Here's what ${name}'s ${top.length} most recent publications are about:\n\n` +
        perPaper.map((line) => `• ${line}`).join("\n\n"),
      results: top.map((p) => ({ label: pubLabel(p), href: pubHref(p) })),
      action: { label: `View all on ${name}'s profile`, href },
    };
  }
}

// --- entry point -----------------------------------------------------------

export async function tryDescribeReply(
  query: string,
  opts?: { contextText?: string },
): Promise<ChatReply | null> {
  if (!isDescribeQuery(query)) return null;

  const texts = [query, opts?.contextText].filter(
    (t): t is string => typeof t === "string" && t.trim().length > 0,
  );
  const wantsPublications = PUBLICATION_WORDS.test(query);

  // 1. A lab member — named in the question, else in the recent conversation.
  let member: MemberApiOut | null = null;
  let ambiguous: MemberApiOut[] | null = null;
  for (const t of texts) {
    const m = await findMemberInText(t);
    if (m && "member" in m) {
      member = m.member;
      break;
    }
    if (m && "ambiguous" in m && !ambiguous) ambiguous = m.ambiguous;
  }
  if (member) return wantsPublications ? describeMemberPublications(member) : describeMember(member);
  if (ambiguous) return ambiguityReply(ambiguous);

  // 2. A specific publication.
  for (const t of texts) {
    const p = await findPublicationInText(t);
    if (p) return describePublication(p);
  }

  // 3. A specific project.
  for (const t of texts) {
    const pr = await findProjectInText(t);
    if (pr) return describeProject(pr);
  }

  // 4. A specific news item.
  for (const t of texts) {
    const n = await findNewsInText(t);
    if (n) return describeNews(n);
  }

  return null;
}
