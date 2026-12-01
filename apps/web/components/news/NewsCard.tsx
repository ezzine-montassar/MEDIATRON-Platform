import Link from "next/link";
import { Link2 } from "lucide-react";
import type { NewsCategory, NewsItem } from "@/lib/data/types";
import { Badge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/utils";

// Spec Table 15's fixed taxonomy.
export const newsCategoryLabels: Record<NewsCategory, string> = {
  phd_defense: "PhD Defense",
  award: "Award",
  open_opportunity: "Open Opportunity",
  seminar: "Seminar",
  conference: "Conference",
  partnership: "Partnership",
  general: "General",
};

export const newsCategoryBadgeVariant: Record<NewsCategory, "lime" | "cyan" | "neutral"> = {
  phd_defense: "lime",
  award: "lime",
  open_opportunity: "cyan",
  seminar: "cyan",
  conference: "neutral",
  partnership: "cyan",
  general: "neutral",
};

export function NewsCard({ item }: { item: NewsItem }) {
  return (
    <Link
      href={`/events/${item.slug}`}
      className="focus-ring block overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/50"
    >
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt="" className="h-40 w-full object-cover" />
      )}
      <div className="p-6">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={newsCategoryBadgeVariant[item.category]}>{newsCategoryLabels[item.category]}</Badge>
          <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
            {formatDate(item.date)}
            {item.endDate ? ` – ${formatDate(item.endDate)}` : ""}
          </span>
        </div>
        <h3 className="mt-3 font-display text-heading-3 text-card-foreground">{item.title}</h3>
        <p className="mt-2 line-clamp-3 text-body-sm text-muted-foreground">{item.excerpt}</p>
        {(item.tags.length > 0 || item.sourceUrl) && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border px-2.5 py-1 text-body-sm text-muted-foreground"
              >
                {tag}
              </span>
            ))}
            {item.sourceUrl && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-body-sm text-muted-foreground">
                <Link2 size={12} /> External source
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
