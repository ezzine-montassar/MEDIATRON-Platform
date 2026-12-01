import { describe, expect, it } from "vitest";

import { parseOpportunityDescription } from "@/lib/opportunityContent";

describe("parseOpportunityDescription", () => {
  it("lifts a 'Période …' line into the period field", () => {
    const parsed = parseOpportunityDescription("Période de stage : du 29 juin au 30 août 2026.");
    expect(parsed.period).toBe("du 29 juin au 30 août 2026");
    expect(parsed.blocks).toEqual([]);
  });

  it("collects a 'Compétences développées :' bullet list into skills", () => {
    const raw = [
      "Compétences développées :",
      "• Python",
      "• Traitement du signal",
    ].join("\n");
    const parsed = parseOpportunityDescription(raw);
    expect(parsed.skills).toEqual(["Python", "Traitement du signal"]);
    expect(parsed.blocks).toEqual([]);
  });

  it("keeps a non-compétences heading + bullets as a list block", () => {
    const raw = ["Le système pourra notamment :", "• détecter", "• classer"].join("\n");
    const parsed = parseOpportunityDescription(raw);
    expect(parsed.blocks).toEqual([
      { kind: "list", heading: "Le système pourra notamment", items: ["détecter", "classer"] },
    ]);
  });

  it("captures an 'NB : …' footnote and drops a redundant 'Date limite' line", () => {
    const raw = ["Date limite : 15 mai 2026", "", "NB : entretien en visioconférence."].join("\n");
    const parsed = parseOpportunityDescription(raw);
    expect(parsed.note).toBe("entretien en visioconférence.");
  });

  it("falls back to plain paragraphs and rejoins soft-wrapped lines", () => {
    const parsed = parseOpportunityDescription("Une première phrase\nqui continue ici.\n\nUn second paragraphe.");
    expect(parsed.blocks).toEqual([
      { kind: "paragraph", text: "Une première phrase qui continue ici." },
      { kind: "paragraph", text: "Un second paragraphe." },
    ]);
  });

  it("is safe on an empty string", () => {
    expect(parseOpportunityDescription("")).toEqual({ period: null, blocks: [], skills: [], note: null });
  });
});
