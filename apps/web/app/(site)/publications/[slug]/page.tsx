import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getAxisById } from "@/lib/data/axes";
import { publicationsApi } from "@/lib/api";
import { toDisplayPublication, sourceLabel, platformNameFromUrl } from "@/lib/adapters";
import { publicationSummary } from "@/lib/publicationSummary";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Reveal } from "@/components/motion/Reveal";
import { typeLabels, typeBadgeVariant } from "@/components/publications/PublicationRow";
import { PublicationContentPanel } from "@/components/publications/PublicationContentPanel";

// Rendered dynamically — see the equivalent note on the member detail page.

const CARD = "rounded-2xl border border-border bg-card p-6 sm:p-8";
const LABEL = "font-mono text-label uppercase tracking-wider text-muted-foreground";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const apiPub = await publicationsApi.getBySlug(params.slug);
  if (!apiPub) return {};
  const publication = toDisplayPublication(apiPub);
  return {
    title: publication.title,
    description: publication.abstract || undefined,
  };
}

export default async function PublicationDetailPage({ params }: { params: { slug: string } }) {
  const apiPub = await publicationsApi.getBySlug(params.slug);
  if (!apiPub) notFound();
  const publication = toDisplayPublication(apiPub);

  const axis = publication.axisId ? getAxisById(publication.axisId) : undefined;
  const summary = publicationSummary(publication);

  // Every publication should offer a way to reach the full text. The "Content"
  // box lists every external platform a copy is known to live on, and — when a
  // PDF is mirrored here (mostly open-access papers, by
  // scripts/backfill_publication_pdfs.py) — offers a download and the
  // page-by-page inline reader.
  const externalPlatforms: { label: string; url: string }[] = [];
  const seenPlatformUrls = new Set<string>();
  const addPlatform = (url: string | undefined, label?: string) => {
    if (!url || seenPlatformUrls.has(url)) return;
    seenPlatformUrls.add(url);
    externalPlatforms.push({ label: label ?? platformNameFromUrl(url), url });
  };
  addPlatform(publication.oaUrl);
  addPlatform(publication.doi ? `https://doi.org/${publication.doi}` : undefined);
  addPlatform(publication.scopusUrl);
  addPlatform(publication.publisherLink);
  publication.sources?.forEach((s) => addPlatform(s.url, sourceLabel(s.name)));

  // Absolute last resort for the handful of legacy entries with no DOI, no
  // Scopus/publisher link and no discovery source — a title search still lets
  // a visitor find and read the paper.
  const searchUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(publication.title)}`;

  const isOpenAccess = Boolean(publication.openAccessType || publication.oaUrl);

  return (
    <Section variant="paper">
      <Reveal>
        <Link
          href="/publications"
          className="focus-ring inline-block font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Publications
        </Link>
      </Reveal>

      {/* Header rectangle — image band (when present) over the title block. */}
      <Reveal delay={0.05} className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
        {publication.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={publication.coverImageUrl}
            alt=""
            className="h-48 w-full border-b border-border object-cover sm:h-60 lg:h-72"
          />
        )}
        <div className="p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={typeBadgeVariant[publication.type]}>{typeLabels[publication.type]}</Badge>
            {publication.classification && <Badge variant="lime">{publication.classification}</Badge>}
            {axis && (
              <Link
                href={`/research#${axis.slug}`}
                className="focus-ring font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-signal-700 dark:hover:text-signal-300"
              >
                {axis.shortTitle}
              </Link>
            )}
          </div>

          <h1 className="mt-4 font-display text-display-2 text-foreground">{publication.title}</h1>

          <div className="mt-6 grid gap-x-10 gap-y-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <p className={LABEL}>Authors</p>
              <p className="mt-1 text-body-lg text-muted-foreground">
                {publication.authorEntries
                  ? publication.authorEntries.map((author, i) => (
                      <span key={i}>
                        {i > 0 && ", "}
                        {author.isLabMember && author.memberSlug ? (
                          <Link
                            href={`/members/${author.memberSlug}`}
                            className="focus-ring underline-offset-4 hover:underline hover:text-foreground"
                          >
                            {author.name}
                          </Link>
                        ) : (
                          author.name
                        )}
                      </span>
                    ))
                  : publication.authors.join(", ")}
              </p>
              <p className={`mt-3 ${LABEL}`}>
                {[publication.venue, publication.year].filter(Boolean).join(" · ")}
              </p>
            </div>

            {((publication.citationCount ?? 0) > 0 || isOpenAccess || publication.scopusUrl) && (
              <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                {publication.citationCount !== undefined && publication.citationCount > 0 && (
                  <Badge variant="neutral">Cited by {publication.citationCount} on Scopus</Badge>
                )}
                {isOpenAccess && <Badge variant="lime">Open access</Badge>}
                {publication.scopusUrl && (
                  <Link
                    href={publication.scopusUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="focus-ring font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-signal-700 dark:hover:text-signal-300"
                  >
                    View on Scopus ↗
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </Reveal>

      {/* Body grid — the "Content" box on the left, the summary rectangle on the right. */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:mt-6 lg:grid-cols-3 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5 lg:gap-6">
          {/* Dark accent box: where to read the paper + the document itself. */}
          <Reveal delay={0.12} className="rounded-2xl bg-abyss-950 p-6 text-center text-mist-50 sm:p-8">
            <h2 className="font-display text-heading-3">Content</h2>
            <div className="mt-5">
              <PublicationContentPanel
                platforms={externalPlatforms}
                pdfUrl={publication.pdfUrl}
                pdfDownloadUrl={publication.pdfDownloadUrl}
                pdfPageCount={publication.pdfPageCount}
                pdfSizeBytes={publication.pdfSizeBytes}
                searchUrl={searchUrl}
                title={publication.title}
              />
            </div>
          </Reveal>

          {publication.keywords.length > 0 && (
            <Reveal delay={0.14} className={CARD}>
              <h2 className="font-display text-heading-3 text-foreground">Keywords</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {publication.keywords.map((keyword) => (
                  <Badge key={keyword} variant="cyan">
                    {keyword}
                  </Badge>
                ))}
              </div>
            </Reveal>
          )}
        </div>

        <Reveal delay={0.1} className={`${CARD} lg:col-span-2`}>
          <h2 className="font-display text-heading-2 text-foreground">
            {summary.generated ? "Summary" : "Abstract"}
          </h2>
          <p className="mt-4 text-body-lg leading-relaxed text-muted-foreground">{summary.text}</p>
          {summary.generated && (
            <p className="mt-4 text-body-sm text-muted-foreground/80">
              Auto-generated from this record — see the source for the author abstract.
            </p>
          )}
        </Reveal>
      </div>
    </Section>
  );
}
