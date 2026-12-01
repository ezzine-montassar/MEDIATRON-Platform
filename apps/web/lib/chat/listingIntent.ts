/** "Show me all <projects / events / publications / members / opportunities>
 * about <topic>" — a faceted listing question that spans one or more
 * resource types and filters them by a subject.
 *
 * Answered straight from the DB list endpoints with keyword matching over
 * each resource's text (title / summary / abstract / bio / tags). Research
 * axes would be the natural filter, but right now nothing is assigned to one
 * (0% coverage) and the axes are all telecom-specific — so a query like
 * "projects in the AI field" has to be matched on words.
 *
 * Returns null unless it recognises at least one resource type AND a topic
 * phrase, so "list all projects" (no topic) still falls through to the static
 * "here's the Projects page" reply, and "publications about X" (single type,
 * publications only) stays with tryTopicPublicationsReply. */

import {
  membersApi,
  newsApi,
  opportunitiesApi,
  projectsApi,
  publicationsApi,
  type PublicationApiOut,
} from "@/lib/api";
import { includesWord, normalize } from "./entities";
import { extractTopicKeywords } from "./publicationsIntent";
import type { ChatAction, ChatReply } from "./reply";

type ResourceType = "projects" | "publications" | "members" | "events" | "opportunities";

const RESOURCE_PATTERNS: { type: ResourceType; re: RegExp }[] = [
  { type: "projects", re: /\bprojects?\b/i },
  { type: "publications", re: /\b(publications?|papers?|articles?|research output|bibliograph\w+)\b/i },
  {
    type: "members",
    re: /\b(members?|researchers?|people|staff|professors?|phd ?students?|scientists?|team members?|colleagues?)\b/i,
  },
  { type: "events", re: /\b(events?|seminars?|conferences?|workshops?|talks?|defen[cs]es?|news)\b/i },
  { type: "opportunities", re: /\b(opportunit\w+|positions?|jobs?|openings?|vacan\w+|internships?|recruit\w*)\b/i },
];

// Greedy prefix so the connector binds to its LAST occurrence — "…events in
// the AI field" resolves to "the AI field", not the first "in" it sees.
const CONNECTOR_LAST =
  /^.*\b(?:about|regarding|concerning|dealing with|involving|related to|linked to|on the topic of|in the (?:field|area|domain) of|around|on|in)\s+(.+)$/i;

const TOPIC_TAIL = /\b(fields?|areas?|domains?|spaces?|sectors?|topics?|subjects?)\b[\s.?!]*$/i;
const LEADING_FILLER = /^(?:the|a|an|all|our|any|some|every|these|those|new)\s+/i;

// Well-known subjects → the words that actually appear in the lab's content.
// Literal, matched whole-word (single) or substring (multi-word).
const TOPIC_SYNONYMS: Record<string, string[]> = {
  ai: [
    "ai", "artificial intelligence", "machine learning", "deep learning", "neural network",
    "neural networks", "reinforcement learning", "federated learning", "explainable ai", "xai",
    "generative", "predictive", "prediction", "classifier", "classification",
  ],
  "artificial intelligence": [
    "artificial intelligence", "ai", "machine learning", "deep learning", "neural network",
    "reinforcement learning", "federated learning",
  ],
  "machine learning": [
    "machine learning", "deep learning", "neural network", "reinforcement learning",
    "supervised", "unsupervised", "federated learning",
  ],
  iot: ["iot", "internet of things", "sensor", "sensors", "lorawan", "lpwan", "wireless sensor", "smart home", "smart cities"],
  "5g": ["5g", "b5g", "beyond 5g", "5g/6g"],
  "6g": ["6g", "beyond 5g", "b5g", "5g/6g"],
  security: [
    "security", "secure", "privacy", "crypto", "encryption", "authentication", "authorization",
    "threat", "attack", "intrusion", "blockchain",
  ],
  blockchain: ["blockchain", "distributed ledger", "smart contract"],
  "network slicing": ["network slicing", "slicing", "nfv", "sdn"],
  nfv: ["nfv", "network function virtualization", "virtualization", "vnf"],
  sdn: ["sdn", "software-defined", "software defined network"],
  "edge computing": ["edge computing", "mec", "fog computing", "edge"],
};

const PAGE: Record<ResourceType, { path: string; browse: string; one: string; many: string }> = {
  projects: { path: "/projects", browse: "the Projects page", one: "project", many: "projects" },
  publications: { path: "/publications", browse: "the Publications page", one: "publication", many: "publications" },
  members: { path: "/members", browse: "the Members page", one: "member", many: "members" },
  events: { path: "/events", browse: "the Events page", one: "event", many: "events" },
  opportunities: { path: "/opportunities", browse: "the Opportunities page", one: "opportunity", many: "opportunities" },
};

const TYPE_TAG: Record<ResourceType, string> = {
  projects: "Project",
  publications: "Publication",
  members: "Member",
  events: "Event",
  opportunities: "Opportunity",
};

export function detectTypes(query: string): Set<ResourceType> {
  const types = new Set<ResourceType>();
  for (const { type, re } of RESOURCE_PATTERNS) if (re.test(query)) types.add(type);
  return types;
}

export function extractTopic(query: string): string | null {
  let raw: string | null = null;
  const m = query.match(CONNECTOR_LAST);
  if (m) raw = m[1];
  else {
    // "AI projects", "5G and IoT publications" — modifier before the first
    // resource noun.
    const positions = RESOURCE_PATTERNS.map((p) => query.search(p.re)).filter((i) => i >= 0);
    const first = positions.length ? Math.min(...positions) : -1;
    if (first > 0) raw = query.slice(0, first);
  }
  if (!raw) return null;
  raw = raw
    .replace(
      /\b(looking|searching|search|find|show|list|give|get|browse|want|need|are|is|there|any|do|does|did|you|have|has|had|got|what|whats|which|tell|me|us|please|our|some|every|new|that|use|uses|using|all)\b/gi,
      " ",
    )
    .replace(/["'?.!,:;()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(TOPIC_TAIL, "")
    .replace(LEADING_FILLER, "")
    .trim();
  // A bare year / pure number is a date filter, not a topic.
  if (!raw || /^\d{2,4}$/.test(raw)) return null;
  // Nothing meaningful survived stopword-stripping (e.g. "the", "any") and it
  // isn't a known subject keyword — treat as "no topic given".
  if (extractTopicKeywords(raw).length === 0 && !(normalize(raw) in TOPIC_SYNONYMS)) return null;
  return raw.length >= 2 && raw.length <= 64 ? raw : null;
}

function expandTopic(topic: string): string[] {
  const key = normalize(topic).replace(LEADING_FILLER, "").replace(TOPIC_TAIL, "").trim();
  if (TOPIC_SYNONYMS[key]) return TOPIC_SYNONYMS[key];
  const firstWord = key.split(/\s+/)[0];
  if (firstWord !== key && TOPIC_SYNONYMS[firstWord]) return TOPIC_SYNONYMS[firstWord];
  const words = extractTopicKeywords(topic);
  if (words.length) return words;
  return key.length >= 2 ? [key] : [];
}

function matchesAny(haystack: string, keywords: string[]): boolean {
  const h = normalize(haystack);
  return keywords.some((k) => (k.includes(" ") ? h.includes(k) : includesWord(h, k)));
}

interface Group {
  type: ResourceType;
  total: number;
  items: ChatAction[];
}

function pubLabel(p: PublicationApiOut): string {
  const y = p.publication_date ? new Date(p.publication_date).getFullYear() : null;
  return y ? `${p.title} (${y})` : p.title;
}

async function collect(type: ResourceType, keywords: string[]): Promise<Group> {
  switch (type) {
    case "projects": {
      const all = await projectsApi.list();
      const m = all.filter((p) =>
        matchesAny(`${p.title} ${p.summary ?? ""} ${p.description ?? ""} ${(p.tags ?? []).join(" ")}`, keywords),
      );
      return {
        type,
        total: m.length,
        items: m.map((p) => ({ label: p.title, href: `/projects/${p.slug ?? p.id}` })),
      };
    }
    case "publications": {
      const all = await publicationsApi.list({ limit: 10000 });
      const m = all.filter((p) =>
        matchesAny(`${p.title} ${(p.keywords ?? []).join(" ")} ${p.abstract ?? ""}`, keywords),
      );
      m.sort((a, b) => (b.publication_date ?? "").localeCompare(a.publication_date ?? ""));
      return {
        type,
        total: m.length,
        items: m.map((p) => ({ label: pubLabel(p), href: `/publications/${p.slug ?? p.id}` })),
      };
    }
    case "members": {
      const all = await membersApi.list();
      const m = all.filter((x) =>
        matchesAny(
          `${x.first_name} ${x.last_name} ${x.title ?? ""} ${x.specialty ?? ""} ${x.bio ?? ""} ${(x.research_interests ?? []).join(" ")}`,
          keywords,
        ),
      );
      return {
        type,
        total: m.length,
        items: m.map((x) => ({ label: `${x.first_name} ${x.last_name}`, href: `/members/${x.slug ?? x.id}` })),
      };
    }
    case "events": {
      const all = await newsApi.list();
      const m = all.filter((n) =>
        matchesAny(`${n.title} ${n.excerpt ?? ""} ${n.content ?? ""} ${(n.tags ?? []).join(" ")}`, keywords),
      );
      m.sort((a, b) => (b.news_date ?? "").localeCompare(a.news_date ?? ""));
      return {
        type,
        total: m.length,
        items: m.map((n) => ({ label: n.title, href: `/events/${n.slug ?? n.id}` })),
      };
    }
    case "opportunities": {
      const all = await opportunitiesApi.list();
      const m = all.filter((p) => matchesAny(`${p.title} ${p.description}`, keywords));
      // No public per-opportunity page — represent the whole group as one link.
      return {
        type,
        total: m.length,
        items: m.length ? [{ label: `${m.length} open opportunit${m.length > 1 ? "ies" : "y"}`, href: "/opportunities" }] : [],
      };
    }
  }
}

function humanList(parts: string[]): string {
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export async function tryTopicListingReply(query: string): Promise<ChatReply | null> {
  const types = detectTypes(query);
  if (types.size === 0) return null;
  // Pure "publications about X" belongs to tryTopicPublicationsReply.
  if (types.size === 1 && types.has("publications")) return null;

  const topic = extractTopic(query);
  if (!topic) return null;
  const keywords = expandTopic(topic);
  if (keywords.length === 0) return null;

  const wanted = [...types];
  const groups = await Promise.all(wanted.map((t) => collect(t, keywords)));
  const nonEmpty = groups.filter((g) => g.total > 0);

  if (nonEmpty.length === 0) {
    return {
      answer: `I couldn't find any ${humanList(wanted.map((t) => PAGE[t].many))} matching "${topic}". Try a broader term, or browse the pages directly.`,
      results: wanted.map((t) => ({ label: `Browse ${PAGE[t].browse}`, href: PAGE[t].path })),
    };
  }

  const counts = humanList(
    nonEmpty.map((g) => `${g.total} ${g.total === 1 ? PAGE[g.type].one : PAGE[g.type].many}`),
  );
  const missing = wanted.filter((t) => !nonEmpty.some((g) => g.type === t));
  const tail = missing.length ? ` (nothing under ${humanList(missing.map((t) => PAGE[t].many))})` : "";
  const answer = `I found ${counts} matching "${topic}":${tail}`;

  // Split a ~18-link budget across the non-empty groups.
  const budget = 18;
  const per = Math.max(3, Math.floor(budget / nonEmpty.length));
  const multi = wanted.length > 1;
  const results: ChatAction[] = [];
  for (const g of nonEmpty) {
    const shown = g.items.slice(0, per);
    for (const it of shown) {
      results.push({ label: `${TYPE_TAG[g.type]} — ${it.label}`, href: it.href });
    }
    // With several types in play there's no single "Browse all" action, so
    // give each truncated group its own way through to the full page.
    if (multi && g.type !== "opportunities" && g.total > shown.length) {
      results.push({ label: `→ all ${g.total} ${PAGE[g.type].many} on ${PAGE[g.type].browse}`, href: PAGE[g.type].path });
    }
  }

  const action = multi
    ? undefined
    : { label: `Browse all on ${PAGE[wanted[0]].browse}`, href: PAGE[wanted[0]].path };

  return { answer, results, action };
}
