"use client";

import { useState } from "react";

/** Cover image + image attachments on the News detail page, as a big
 * preview with a thumbnail strip. Fed by lib/newsGallery's galleryUrls. */
export function NewsDetailGallery({ images }: { images: string[] }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) return null;

  return (
    <div className="mt-8">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[Math.min(active, images.length - 1)]}
        alt=""
        className="w-full rounded-xl border border-border object-cover"
      />
      {images.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === active ? "true" : undefined}
              className={`focus-ring h-16 w-24 overflow-hidden rounded-lg border transition ${
                i === active ? "border-primary" : "border-border opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
