import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { newsApi } from "@/lib/api";
import { toDisplayNews } from "@/lib/adapters";
import { Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MarkdownContent } from "@/components/ui/MarkdownContent";
import { Reveal } from "@/components/motion/Reveal";
import { newsCategoryBadgeVariant, newsCategoryLabels } from "@/components/news/NewsCard";
import { NewsDetailGallery } from "@/components/news/NewsDetailGallery";
import { galleryUrls } from "@/lib/newsGallery";
import { formatDate } from "@/lib/utils";

const CARD = "rounded-2xl border border-border bg-card p-6 sm:p-7";
const LABEL = "font-mono text-label uppercase tracking-wider text-muted-foreground";
const SIDEBAR_LINK = "focus-ring text-body text-signal-700 underline-offset-4 hover:underline dark:text-signal-300";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const apiNews = await newsApi.getBySlug(params.slug);
  if (!apiNews) return {};
  return {
    title: apiNews.title,
    description: apiNews.excerpt ?? undefined,
  };
}

export default async function NewsDetailPage({ params }: { params: { slug: string } }) {
  const apiNews = await newsApi.getBySlug(params.slug);
  if (!apiNews) notFound();
  const item = toDisplayNews(apiNews);
  const gallery = galleryUrls(item);

  return (
    <Section variant="paper">
      <Reveal>
        <Link
          href="/events"
          className="focus-ring inline-block font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
        >
          ← News
        </Link>
      </Reveal>

      {/* Two-column editorial layout: the article on the left, every structured
       * fact (date, source, downloads, participants…) collected into a sticky
       * rail on the right so the wide content area doesn't read as half-empty. */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-3 lg:items-start lg:gap-12">
        <div className="min-w-0 lg:col-span-2">
          <Reveal>
            <h1 className="font-display text-display-2 text-foreground">{item.title}</h1>
          </Reveal>

          {gallery.length > 0 && (
            <Reveal delay={0.05}>
              <NewsDetailGallery images={gallery} />
            </Reveal>
          )}

          {/* Excerpt is the only description we have for a link-shared item
           * (content is optional there) — always show it when present, ahead
           * of the fuller local content, so link-shares aren't left blank. */}
          {item.excerpt && (
            <Reveal delay={0.08}>
              <p className="mt-8 max-w-[72ch] text-body-lg text-foreground">{item.excerpt}</p>
            </Reveal>
          )}

          {item.content && (
            <Reveal delay={0.1}>
              <MarkdownContent content={item.content} className="mt-6 max-w-[72ch]" />
            </Reveal>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Reveal as="div" delay={0.05} className={CARD}>
            <div className="space-y-6">
              <div>
                <p className={LABEL}>Type</p>
                <div className="mt-2">
                  <Badge variant={newsCategoryBadgeVariant[item.category]}>
                    {newsCategoryLabels[item.category]}
                  </Badge>
                </div>
              </div>

              <div>
                <p className={LABEL}>{item.endDate ? "Dates" : "Date"}</p>
                <p className="mt-1.5 text-body text-card-foreground">
                  {formatDate(item.date)}
                  {item.endDate ? ` – ${formatDate(item.endDate)}` : ""}
                </p>
              </div>

              {item.sourceName && (
                <div>
                  <p className={LABEL}>Source</p>
                  {item.sourceUrl ? (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-1.5 inline-block ${SIDEBAR_LINK}`}
                    >
                      {item.sourceName} ↗
                    </a>
                  ) : (
                    <p className="mt-1.5 text-body text-card-foreground">{item.sourceName}</p>
                  )}
                </div>
              )}

              {item.tags.length > 0 && (
                <div>
                  <p className={LABEL}>Tags</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-border px-2.5 py-1 text-body-sm text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {(item.sourceUrl || item.documentUrl) && (
              <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6">
                {item.sourceUrl && (
                  <Button href={item.sourceUrl} variant="primary" className="w-full">
                    View original publication ↗
                  </Button>
                )}
                {item.documentUrl && (
                  <Button href={item.documentUrl} variant="outline" className="w-full">
                    Download flyer (PDF)
                  </Button>
                )}
              </div>
            )}

            {item.attachments.length > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Attachments</p>
                <ul className="mt-3 space-y-2">
                  {item.attachments.map((attachment) => (
                    <li key={attachment.id}>
                      <a href={attachment.downloadUrl} className={`inline-block ${SIDEBAR_LINK}`}>
                        {attachment.label || attachment.originalFilename}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {item.members.length > 0 && (
              <div className="mt-6 border-t border-border pt-6">
                <p className={LABEL}>Participants</p>
                <ul className="mt-3 space-y-1.5">
                  {item.members.map((member) => (
                    <li key={member.id}>
                      {member.slug ? (
                        <Link href={`/members/${member.slug}`} className={SIDEBAR_LINK}>
                          {member.name}
                        </Link>
                      ) : (
                        <span className="text-body text-muted-foreground">{member.name}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Reveal>
        </aside>
      </div>
    </Section>
  );
}
