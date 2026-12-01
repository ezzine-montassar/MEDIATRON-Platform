import type { Metadata } from "next";
import { newsApi } from "@/lib/api";
import { toDisplayNews } from "@/lib/adapters";
import { NewsListing } from "@/components/news/NewsListing";

export const metadata: Metadata = {
  title: "Events",
  description: "Latest news, events, and announcements from MEDIATRON.",
};

export default async function EventsPage() {
  const sortedNews = (await newsApi.list()).map(toDisplayNews).sort((a, b) => b.date.localeCompare(a.date));

  return <NewsListing news={sortedNews} />;
}
