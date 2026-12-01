import type { NewsItem } from "@/lib/data/types";

const IMAGE_RE = /\.(jpe?g|png|webp|gif)$/i;

/** The rotating image strip on a NewsFeatureCard: the cover image first,
 * then every image-type attachment (the chosen mechanism for "plusieurs
 * images" — see plan §4). De-duplicated; empty when the item has no
 * pictures at all (the card then shows a category-tinted placeholder). */
export function galleryUrls(item: NewsItem): string[] {
  const urls: string[] = [];
  if (item.imageUrl) urls.push(item.imageUrl);
  for (const a of item.attachments) {
    if (IMAGE_RE.test(a.originalFilename)) urls.push(a.url);
  }
  return [...new Set(urls)];
}
