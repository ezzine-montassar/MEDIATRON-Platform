/**
 * Opportunity descriptions are stored as a single free-text field, but the Lab
 * Head writes them in a light, predictable shape:
 *
 *   Période de stage : du 29 juin au 30 août 2026.
 *
 *   <intro paragraph>
 *
 *   Le système pourra notamment :
 *   • point one
 *   • point two
 *
 *   Compétences développées :
 *   • skill one
 *   • skill two
 *
 *   NB : <closing note>
 *
 * This parser lifts that structure so the public card can render period +
 * deadline as chips, competencies as tags, and the NB as a footnote — instead
 * of one grey wall of text. Anything it doesn't recognise falls through as a
 * plain paragraph, so a lab head can still just type prose.
 */

export type OpportunityBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; heading: string; items: string[] };

export interface ParsedOpportunity {
  /** e.g. "du 29 juin au 30 août 2026" — null when no "Période …" line is present. */
  period: string | null;
  blocks: OpportunityBlock[];
  /** Items from a "Compétences développées :" list, rendered as tags. */
  skills: string[];
  /** Text after an "NB :" marker, rendered as a de-emphasised footnote. */
  note: string | null;
}

const BULLET_RE = /^\s*[•\-*]\s+/;

function stripTrailingPunctuation(value: string): string {
  return value.replace(/\s*[;.]+\s*$/, "").trim();
}

export function parseOpportunityDescription(raw: string): ParsedOpportunity {
  const chunks = (raw ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  let period: string | null = null;
  let note: string | null = null;
  let skills: string[] = [];
  const blocks: OpportunityBlock[] = [];

  for (const chunk of chunks) {
    const lines = chunk
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const first = lines[0];

    // "Période de stage : …" — lifted into a chip.
    const periodMatch = first.match(/^p[ée]riode(?:\s+de\s+stage)?\s*:\s*(.+)$/i);
    if (periodMatch && lines.length === 1) {
      period = stripTrailingPunctuation(periodMatch[1]);
      continue;
    }

    // Redundant with the deadline chip — drop it.
    if (lines.length === 1 && /^date\s+limite/i.test(first)) continue;

    // "NB : …" footnote (may wrap over several lines).
    if (/^nb\s*[:—-]/i.test(first)) {
      note = chunk.replace(/^nb\s*[:—-]\s*/i, "").replace(/\s*\n\s*/g, " ").trim();
      continue;
    }

    // "<heading> :" followed by bullet lines.
    const bulletLines = lines.filter((line) => BULLET_RE.test(line));
    const headingIsLabel = /:\s*$/.test(first) && !BULLET_RE.test(first);
    if (headingIsLabel && bulletLines.length >= 2) {
      const heading = first.replace(/\s*:\s*$/, "").trim();
      const items = bulletLines.map((line) => stripTrailingPunctuation(line.replace(BULLET_RE, "")));
      if (/^comp[ée]tences/i.test(heading)) {
        skills = items;
      } else {
        blocks.push({ kind: "list", heading, items });
      }
      continue;
    }

    // Plain paragraph — rejoin soft-wrapped lines.
    blocks.push({ kind: "paragraph", text: lines.join(" ") });
  }

  return { period, blocks, skills, note };
}
