import Link from "next/link";
import { Section } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { NewsFeatureCard } from "@/components/news/NewsFeatureCard";
import { newsApi } from "@/lib/api";
import { toDisplayNews } from "@/lib/adapters";
import { pickHomeAnnouncements } from "@/lib/newsHome";

/**
 * Home preview — the 2 most recent items rendered with the same big
 * media-left/right editorial panels as the /events page (NewsFeatureCard). With
 * only a cover image the card drops its carousel and shows a static photo. This
 * "large alternating panels" rhythm is intentionally unlike the poster wall
 * (publications), spotlight (projects) and list (opportunities) above it.
 */
export async function NewsAnnouncements() {
  const news = (await newsApi.list()).map(toDisplayNews);
  const latest = pickHomeAnnouncements(news, 2);

  if (latest.length === 0) return null;

  return (
    <Section variant="mist" id="events">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <Reveal>
          <h2 className="font-display text-heading-1">News and announcements</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <Link
            href="/events"
            className="font-mono text-label uppercase tracking-wider text-muted-foreground transition-colors hover:text-signal-700 dark:hover:text-signal-300"
          >
            View all news
          </Link>
        </Reveal>
      </div>

      <StaggerList className="mt-12 space-y-6">
        {latest.map((item, index) => (
          <StaggerItem key={item.id}>
            <NewsFeatureCard item={item} index={index} />
          </StaggerItem>
        ))}
      </StaggerList>
    </Section>
  );
}
