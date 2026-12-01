import Link from "next/link";
import type { ReactNode } from "react";
import type { Publication } from "@/lib/data/types";
import { publicationSummary } from "@/lib/publicationSummary";
import { Badge } from "@/components/ui/Badge";

export const typeLabels: Record<Publication["type"], string> = {
  journal: "Journal",
  conference: "Conference",
  book_chapter: "Book Chapter",
  preprint: "Preprint",
};

export const typeBadgeVariant: Record<Publication["type"], "lime" | "cyan" | "neutral"> = {
  journal: "cyan",
  conference: "cyan",
  book_chapter: "neutral",
  preprint: "lime",
};

export function PublicationRow({
  publication,
  href,
  statusBadge,
  actions,
}: {
  publication: Publication;
  /** Overrides the default `/publications/{slug}` link. Pass `null` to render
   * a non-navigable card instead — e.g. a member's own draft that isn't
   * public yet, so linking to it would just 404. */
  href?: string | null;
  /** Extra badge (e.g. review status) shown next to the type badge — used on
   * the member dashboard's own publications list, not on the public one. */
  statusBadge?: ReactNode;
  /** Row-level actions (edit/delete...) shown under the metadata line. */
  actions?: ReactNode;
}) {
  const resolvedHref = href === undefined ? `/publications/${publication.slug}` : href;
  const summary = publicationSummary(publication);

  return (
    // `group relative` + the stretched <Link> below turns the whole card into
    // one click target (a modern card link) without nesting <a> inside <a>:
    // the title link's ::after covers the card, and the author / DOI links
    // sit above it with `relative z-10` so they stay independently clickable.
    <div className="group relative flex gap-4 rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/50 hover:bg-muted/40">
      {publication.coverImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={publication.coverImageUrl}
          alt=""
          className="hidden h-20 w-16 shrink-0 rounded-md border border-border object-cover sm:block"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 font-display text-heading-3 text-card-foreground">
            {resolvedHref ? (
              <Link
                href={resolvedHref}
                className="focus-ring rounded-sm transition-colors after:absolute after:inset-0 after:rounded-xl group-hover:text-foreground"
              >
                {publication.title}
              </Link>
            ) : (
              publication.title
            )}
          </h3>
          <div className="flex shrink-0 items-center gap-2">
            {publication.pdfUrl ? (
              <Badge variant="neutral" className="shrink-0">
                PDF
              </Badge>
            ) : (
              publication.oaUrl && (
                <Badge variant="neutral" className="shrink-0">
                  OA
                </Badge>
              )
            )}
            <Badge variant={typeBadgeVariant[publication.type]} className="shrink-0">
              {typeLabels[publication.type]}
            </Badge>
            {publication.classification && (
              <Badge variant="lime" className="shrink-0">
                {publication.classification}
              </Badge>
            )}
            {statusBadge}
          </div>
        </div>

        <p className="mt-3 font-mono text-label uppercase tracking-wider text-muted-foreground">Authors</p>
        <p className="mt-1 text-body-sm text-muted-foreground">
          {publication.authorEntries
            ? publication.authorEntries.map((author, i) => (
                <span key={i}>
                  {i > 0 && ", "}
                  {author.isLabMember && author.memberSlug ? (
                    <Link
                      href={`/members/${author.memberSlug}`}
                      className="focus-ring relative z-10 underline-offset-4 hover:text-foreground hover:underline"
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

        <p className="mt-3 line-clamp-3 text-body-sm text-muted-foreground">{summary.text}</p>

        <p className="mt-3 font-mono text-label uppercase tracking-wider text-muted-foreground">
          {[publication.venue, publication.year].filter(Boolean).join(" · ")}
          {publication.doi && (
            <>
              {" · "}
              <a
                href={`https://doi.org/${publication.doi}`}
                target="_blank"
                rel="noreferrer"
                className="focus-ring relative z-10 underline-offset-4 hover:underline"
              >
                DOI
              </a>
            </>
          )}
        </p>
        {actions && (
          <div className="relative z-10 mt-3 flex items-center gap-4 border-t border-border pt-3">{actions}</div>
        )}
      </div>
    </div>
  );
}
