interface HomeAnnouncementLike {
  date: string;
}

/** Spec 3.6.4: "The 3 most recent news items are surfaced on the Home page
 * in a dedicated News & Announcements block" — an automatic preview, not an
 * admin-curated one. */
export function pickHomeAnnouncements<T extends HomeAnnouncementLike>(items: T[], count = 3): T[] {
  return items
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, count);
}
