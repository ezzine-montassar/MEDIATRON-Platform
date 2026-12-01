"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDownWideNarrow, ArrowUpWideNarrow, BarChart3, Download, FileText } from "lucide-react";
import type { Publication } from "@/lib/data/types";
import { FilterBar } from "@/components/ui/FilterBar";
import { PagedListing } from "@/components/ui/PagedListing";
import { Button } from "@/components/ui/Button";
import {
  buildPublicationFacets,
  buildPublicationSelects,
  emptyPublicationFilterState,
  isPublicationFilterDirty,
  matchesPublicationFilters,
  sortPublications,
  type PublicationFilterState,
} from "@/lib/filters/publications";
import { typeLabels } from "./PublicationRow";
import { PublicationFeatureCard } from "./PublicationFeatureCard";

function escapeCsvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function downloadCsv(publications: Publication[]): void {
  const header = ["Title", "Authors", "Venue", "Year", "Type", "Classification", "DOI"];
  const rows = publications.map((p) => [
    p.title,
    p.authors.join("; "),
    p.venue,
    p.year != null ? String(p.year) : "",
    typeLabels[p.type],
    p.classification ?? "",
    p.doi ?? "",
  ]);
  const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "publications.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

function printPdf(publications: Publication[]): void {
  const win = window.open("", "_blank");
  if (!win) return;
  const rows = publications
    .map(
      (p) =>
        `<tr><td>${escapeHtml(p.title)}</td><td>${escapeHtml(p.authors.join(", "))}</td>` +
        `<td>${escapeHtml(p.venue)}</td><td>${p.year ?? ""}</td><td>${typeLabels[p.type]}</td></tr>`,
    )
    .join("");
  win.document.write(`<!doctype html><html><head><title>Publications</title><meta charset="utf-8" />
    <style>
      body { font-family: system-ui, sans-serif; padding: 32px; color: #1a1a1a; }
      h1 { font-size: 20px; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #ddd; vertical-align: top; }
      th { text-transform: uppercase; letter-spacing: 0.04em; font-size: 10px; color: #666; }
    </style></head><body>
    <h1>MEDIATRON Publications (${publications.length})</h1>
    <table><thead><tr><th>Title</th><th>Authors</th><th>Venue</th><th>Year</th><th>Type</th></tr></thead>
    <tbody>${rows}</tbody></table>
    </body></html>`);
  win.document.close();
  win.focus();
  win.print();
}

export function PublicationsListing({ publications }: { publications: Publication[] }) {
  const searchParams = useSearchParams();
  const yearParam = searchParams.get("year");

  const baseline = useMemo<PublicationFilterState>(
    () => emptyPublicationFilterState({ year: yearParam }),
    [yearParam],
  );
  const [state, setState] = useState<PublicationFilterState>(baseline);
  const patch = (next: Partial<PublicationFilterState>) => setState((prev) => ({ ...prev, ...next }));

  const facets = useMemo(() => buildPublicationFacets(publications), [publications]);

  const filtered = useMemo(
    () => sortPublications(publications.filter((pub) => matchesPublicationFilters(pub, state)), state),
    [publications, state],
  );

  return (
    <div>
      <FilterBar
        search={state.search}
        onSearchChange={(v) => patch({ search: v })}
        searchPlaceholder="Search by title, author, journal/conference, or DOI..."
        selects={buildPublicationSelects(state, patch, facets)}
        isDirty={isPublicationFilterDirty(state, baseline)}
        onReset={() => setState(baseline)}
        actions={
          <>
            <button
              type="button"
              onClick={() => patch({ sort: state.sort === "desc" ? "asc" : "desc" })}
              aria-label={
                state.sort === "desc"
                  ? "Sorted newest first — click for oldest first"
                  : "Sorted oldest first — click for newest first"
              }
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-body-sm text-foreground hover:border-primary/50"
            >
              {state.sort === "desc" ? (
                <ArrowDownWideNarrow className="h-4 w-4" />
              ) : (
                <ArrowUpWideNarrow className="h-4 w-4" />
              )}
              Year {state.sort === "desc" ? "(newest)" : "(oldest)"}
            </button>
            <Button href="/publications/stats" variant="outline" className="gap-1.5">
              <BarChart3 className="h-4 w-4" /> Statistics
            </Button>
            <Button variant="outline" className="gap-1.5" onClick={() => downloadCsv(filtered)}>
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button variant="outline" className="gap-1.5" onClick={() => printPdf(filtered)}>
              <FileText className="h-4 w-4" /> PDF
            </Button>
          </>
        }
      />

      {filtered.length === 0 ? (
        <p className="mt-16 text-body text-muted-foreground">No publications match your search.</p>
      ) : (
        <div className="mt-8">
          <PagedListing
            items={filtered}
            itemNoun="publications"
            ariaLabel="Publications pages"
            listClassName="mt-6 space-y-5"
            getKey={(publication) => publication.id}
            renderItem={(publication) => <PublicationFeatureCard publication={publication} />}
          />
        </div>
      )}
    </div>
  );
}
