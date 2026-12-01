"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Link2, Newspaper } from "lucide-react";
import type { NewsItem } from "@/lib/data/types";
import { Badge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/utils";
import { galleryUrls } from "@/lib/newsGallery";
import { newsCategoryLabels, newsCategoryBadgeVariant } from "./NewsCard";

const ROTATE_MS = 4500;

/**
 * Public /news listing card — the "rotating image gallery on the left or
 * right, alternating" layout (plan §9c). The gallery is the cover image plus
 * every image attachment (see lib/newsGallery); it auto-advances when there
 * is more than one and pauses on hover. `index` (position in the current
 * page) decides the side.
 *
 * Structure mirrors PublicationRow: a `group relative` wrapper with a
 * stretched <Link> (::after covers the card) so the carousel <button>s can
 * sit above it with `relative z-10` — no <button> nested inside an <a>.
 */
export function NewsFeatureCard({ item, index }: { item: NewsItem; index: number }) {
  const images = galleryUrls(item);
  const [active, setActive] = useState(0);
  const paused = useRef(false);
  const mediaRight = index % 2 === 1;

  useEffect(() => {
    if (images.length < 2) return;
    const id = window.setInterval(() => {
      if (!paused.current) setActive((a) => (a + 1) % images.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [images.length]);

  function step(delta: number) {
    setActive((a) => (a + delta + images.length) % images.length);
  }

  return (
    <div
      className="group relative grid overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/50 md:grid-cols-2"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
    >
      <div
        className={`relative aspect-[16/10] w-full overflow-hidden bg-muted md:aspect-auto md:min-h-[16rem] ${
          mediaRight ? "md:order-2" : "md:order-1"
        }`}
      >
        {images.length === 0 ? (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-signal-400/10 via-card to-primary/10">
            <Newspaper className="h-14 w-14 text-primary/30" aria-hidden />
          </div>
        ) : (
          images.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                i === active ? "opacity-100" : "opacity-0"
              }`}
            />
          ))
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous image"
              className="focus-ring absolute left-2 top-1/2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/80 text-foreground opacity-0 backdrop-blur transition group-hover:opacity-100 hover:text-primary"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next image"
              className="focus-ring absolute right-2 top-1/2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/80 text-foreground opacity-0 backdrop-blur transition group-hover:opacity-100 hover:text-primary"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
              {images.map((src, i) => (
                <span
                  key={src}
                  className={`h-1.5 rounded-full transition-all ${
                    i === active ? "w-4 bg-primary" : "w-1.5 bg-card/70"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className={`flex flex-col p-6 md:p-8 ${mediaRight ? "md:order-1" : "md:order-2"}`}>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={newsCategoryBadgeVariant[item.category]}>{newsCategoryLabels[item.category]}</Badge>
          <span className="font-mono text-label uppercase tracking-wider text-muted-foreground">
            {formatDate(item.date)}
            {item.endDate ? ` – ${formatDate(item.endDate)}` : ""}
          </span>
        </div>

        <h3 className="mt-3 font-display text-heading-2 text-card-foreground">
          <Link
            href={`/events/${item.slug}`}
            className="focus-ring rounded-sm transition-colors after:absolute after:inset-0 after:rounded-2xl group-hover:text-foreground"
          >
            {item.title}
          </Link>
        </h3>
        <p className="mt-3 line-clamp-3 text-body text-muted-foreground">{item.excerpt}</p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {item.tags.slice(0, 4).map((tag) => (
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
          <span className="ml-auto inline-flex items-center gap-1.5 text-body-sm font-medium text-primary transition-transform group-hover:translate-x-0.5">
            Read more <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </div>
  );
}
