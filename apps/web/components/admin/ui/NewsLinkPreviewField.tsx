'use client';

import { useState } from 'react';
import { FileText, Link2, Loader2 } from 'lucide-react';
import { adminNewsApi, type NewsLinkPreviewApiOut } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';
import { inputClass } from './FormChrome';
import type { NewsImage } from './NewsImageField';

export type NewsDocument = { document_media_id: string; document_url: string; original_filename: string | null };

// Lets an admin paste a source_url (a Facebook post, a partner site's news
// page...) and pull a cover image + summary out of it instead of manually
// re-downloading/retyping them — see POST /news/link-preview. Nothing is
// auto-applied: every suggestion below needs an explicit "Use as ..." click,
// same interaction as PublicationAttachmentField's "extracted from the
// document" panel.
export function NewsLinkPreviewField({
  sourceUrl,
  sourceName,
  onSourceUrlChange,
  onSourceNameChange,
  onApplyTitle,
  onApplyExcerpt,
  onApplySourceName,
  onApplyImage,
  onApplyDocument,
}: {
  sourceUrl: string;
  sourceName: string;
  onSourceUrlChange: (value: string) => void;
  onSourceNameChange: (value: string) => void;
  onApplyTitle?: (title: string) => void;
  onApplyExcerpt: (excerpt: string) => void;
  onApplySourceName: (name: string) => void;
  onApplyImage: (image: NewsImage) => void;
  onApplyDocument: (doc: NewsDocument) => void;
}) {
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<NewsLinkPreviewApiOut | null>(null);

  async function handleFetch() {
    const url = sourceUrl.trim();
    if (!url) return;
    setFetching(true);
    setError(null);
    setSuggestion(null);
    try {
      const result = await adminNewsApi.fetchLinkPreview(url);
      setSuggestion(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not fetch a preview from that link.');
    } finally {
      setFetching(false);
    }
  }

  const cls = inputClass('orange');
  const hasSuggestions =
    suggestion &&
    (suggestion.image_url ||
      suggestion.document_media_id ||
      suggestion.suggested_title ||
      suggestion.suggested_excerpt ||
      suggestion.suggested_source_name);

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 block text-xs font-semibold uppercase tracking-wide text-gray-500">
        Source link (Facebook post, article URL...)
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          placeholder="https://..."
          value={sourceUrl}
          onChange={(e) => onSourceUrlChange(e.target.value)}
          className={cls}
        />
        <button
          type="button"
          onClick={handleFetch}
          disabled={!sourceUrl.trim() || fetching}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {fetching ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
          {fetching ? 'Fetching…' : 'Fetch preview'}
        </button>
      </div>

      <div className="mt-4">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500">
          Source name (e.g. SUP&apos;COM)
        </label>
        <input type="text" value={sourceName} onChange={(e) => onSourceNameChange(e.target.value)} className={cls} />
      </div>

      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

      {suggestion && !hasSuggestions && !error && (
        <p className="mt-3 text-xs text-gray-500">Nothing usable was found on that page.</p>
      )}

      {hasSuggestions && (
        <div className="mt-4 rounded-xl border border-dashed border-gray-300 bg-white p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Extracted from the link</p>

          {suggestion!.image_url && suggestion!.image_media_id && (
            <div className="mt-3 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={suggestion!.image_url}
                alt=""
                className="h-16 w-16 shrink-0 rounded-lg border border-gray-100 object-cover"
              />
              <button
                type="button"
                onClick={() => onApplyImage({ image_media_id: suggestion!.image_media_id!, image_url: suggestion!.image_url! })}
                className="text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900"
              >
                Use as cover image
              </button>
            </div>
          )}

          {suggestion!.document_media_id && suggestion!.document_url && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-1.5 truncate text-gray-700">
                <FileText size={14} className="shrink-0 text-gray-400" />
                {suggestion!.document_original_filename ?? 'document.pdf'}
              </span>
              <button
                type="button"
                onClick={() =>
                  onApplyDocument({
                    document_media_id: suggestion!.document_media_id!,
                    document_url: suggestion!.document_url!,
                    original_filename: suggestion!.document_original_filename,
                  })
                }
                className="shrink-0 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900"
              >
                Attach flyer
              </button>
            </div>
          )}

          {suggestion!.suggested_title && onApplyTitle && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-gray-700">Title: &quot;{suggestion!.suggested_title}&quot;</span>
              <button
                type="button"
                onClick={() => onApplyTitle(suggestion!.suggested_title!)}
                className="shrink-0 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900"
              >
                Use as title
              </button>
            </div>
          )}

          {suggestion!.suggested_excerpt && (
            <div className="mt-3 flex items-start justify-between gap-3">
              <span className="min-w-0 text-gray-700">{suggestion!.suggested_excerpt}</span>
              <button
                type="button"
                onClick={() => onApplyExcerpt(suggestion!.suggested_excerpt!)}
                className="shrink-0 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900"
              >
                Use as excerpt
              </button>
            </div>
          )}

          {suggestion!.suggested_source_name && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-gray-700">Source: {suggestion!.suggested_source_name}</span>
              <button
                type="button"
                onClick={() => onApplySourceName(suggestion!.suggested_source_name!)}
                className="shrink-0 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900"
              >
                Use as source name
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
