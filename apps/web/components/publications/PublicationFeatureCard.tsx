import Link from "next/link";
import type { Publication, PublicationAuthorEntry } from "@/lib/data/types";
import { Badge } from "@/components/ui/Badge";
import { typeLabels, typeBadgeVariant } from "./PublicationRow";

/** Lab members first (in their original order), external co-authors after. */
function orderedAuthorEntries(publication: Publication): PublicationAuthorEntry[] | null {
  if (!publication.authorEntries) return null;
  const internal = publication.authorEntries.filter((a) => a.isLabMember);
  const external = publication.authorEntries.filter((a) => !a.isLabMember);
  return [...internal, ...external];
}

function formatAddedDate(iso?: string): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("fr-FR", { year: "numeric", month: "short" });
}

/**
 * Public /publications listing card — a fixed-height row with the cover
 * image always on the left and the title/authors/meta column always on the
 * right, at a fixed `[306px_1fr]` split. The image itself is a fixed,
 * landscape-oriented box (260×150) centered in a full-height slot sized so
 * its left/right margin matches the top/bottom margin the row height already
 * gives it (~23px on every side) — so the reserved column stays identical
 * whether or not a given publication has a cover image. Text is clamped and
 * the footer is a single truncating line, so every row shares one compact
 * frame.
 */
export function PublicationFeatureCard({ publication }: { publication: Publication }) {
  const authors = orderedAuthorEntries(publication);
  const addedDate = formatAddedDate(publication.updatedAt);
  const fullText = publication.pdfUrl ? "pdf" : publication.oaUrl ? "oa" : "none";

  return (
    <div className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/30 md:grid md:h-[228px] md:grid-cols-[306px_1fr] md:gap-5">
      {publication.coverImageUrl && (
        <div className="aspect-[16/9] w-full overflow-hidden rounded-xl md:hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={publication.coverImageUrl}
            alt=""
            className="h-full w-full rounded-xl border border-border object-cover"
          />
        </div>
      )}

      <div className="hidden md:flex md:h-full md:w-[306px] md:shrink-0 md:items-center md:justify-center">
        {publication.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={publication.coverImageUrl}
            alt=""
            className="h-[150px] w-[260px] rounded-xl border border-border object-cover"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-col justify-between overflow-hidden">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={typeBadgeVariant[publication.type]}>{typeLabels[publication.type]}</Badge>
            {publication.classification && <Badge variant="lime">{publication.classification}</Badge>}
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-display text-heading-2 text-card-foreground">
            <Link
              href={`/publications/${publication.slug}`}
              className="focus-ring rounded-sm transition-colors after:absolute after:inset-0 after:rounded-2xl group-hover:text-foreground"
            >
              {publication.title}
            </Link>
          </h3>

          <p className="mt-1.5 line-clamp-2 text-body-sm text-muted-foreground">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Authors
            </span>
            {authors
              ? authors.map((author, i) => (
                  <span key={i}>
                    {i > 0 && ", "}
                    {author.isLabMember && author.memberSlug ? (
                      <Link
                        href={`/members/${author.memberSlug}`}
                        className="focus-ring relative z-10 font-semibold text-brand-800 underline-offset-4 drop-shadow-sm hover:underline dark:text-primary"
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
        </div>

        <p className="mt-1.5 truncate border-t border-border pt-1.5 font-mono text-label uppercase tracking-wider text-muted-foreground">
          {[publication.venue, publication.year].filter(Boolean).join(" · ")}
          {addedDate && ` · Added ${addedDate}`}
          {" · "}
          {fullText === "pdf" ? "PDF available" : fullText === "oa" ? "Open access link" : "No PDF"}
        </p>
      </div>
    </div>
  );
}
