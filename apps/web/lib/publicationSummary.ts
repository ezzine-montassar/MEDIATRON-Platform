import type { Publication, PublicationType } from "@/lib/data/types";

export interface PublicationSummary {
  text: string;
  /** true when the text was synthesised from metadata because no real
   * abstract/description was on record — the UI labels these differently
   * ("Summary" vs "Abstract") so a visitor knows it's auto-generated. */
  generated: boolean;
}

// Kept local (rather than imported from PublicationRow) so this helper has no
// dependency on a React component — it's used from both server and client code.
const TYPE_NOUN: Record<PublicationType, string> = {
  journal: "journal article",
  conference: "conference paper",
  book_chapter: "book chapter",
  preprint: "preprint",
};

function formatAuthorList(authors: string[]): string {
  const names = authors.filter(Boolean);
  if (names.length === 0) return "MEDIATRON researchers";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length <= 4) return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${names.slice(0, 3).join(", ")} and ${names.length - 3} others`;
}

/** The description shown for a publication on the listing and detail pages.
 *
 * Layered fallback, matching the "always show a description" requirement:
 *   1. the real abstract, when a member / the lab head entered one (or the
 *      OpenAlex backfill filled it — see
 *      apps/api/scripts/backfill_publication_abstracts.py);
 *   2. otherwise a sentence generated here from the metadata we do have
 *      (type, authors, venue, year, keywords) so the section is never empty.
 */
export function publicationSummary(pub: Publication): PublicationSummary {
  const real = pub.abstract?.trim();
  if (real) return { text: real, generated: false };

  const noun = TYPE_NOUN[pub.type] ?? "publication";
  let sentence = `A ${noun} by ${formatAuthorList(pub.authors)}`;
  if (pub.venue) {
    sentence += pub.type === "book_chapter" ? `, published by ${pub.venue}` : `, published in ${pub.venue}`;
  }
  if (pub.year) sentence += ` (${pub.year})`;
  sentence += ".";

  if (pub.classification) {
    sentence += ` It is classified ${pub.classification}.`;
  }
  if (pub.citationCount !== undefined && pub.citationCount > 0) {
    sentence += ` It has been cited ${pub.citationCount} time${pub.citationCount === 1 ? "" : "s"} on Scopus.`;
  }

  const keywords = pub.keywords.filter(Boolean).slice(0, 4);
  if (keywords.length > 0) {
    sentence += ` Topics covered include ${keywords.join(", ")}.`;
  } else if (pub.doi) {
    sentence += ` The full record is available via DOI ${pub.doi}.`;
  }

  if (pub.openAccessType || pub.oaUrl) {
    sentence += " This work is openly accessible online.";
  }

  return { text: sentence, generated: true };
}
