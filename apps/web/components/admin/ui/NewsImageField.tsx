'use client';

import { useRef, useState } from 'react';
import { ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { adminNewsApi } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';

export type NewsImage = { image_media_id: string; image_url: string };

// Used on both the News Add and Edit admin forms — uploads straight to
// POST /news/image and lifts the result to the parent form, which sends
// image_media_id along with the rest of the fields on submit.
export function NewsImageField({
  image,
  onChange,
}: {
  image: NewsImage | null;
  onChange: (image: NewsImage | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  // Uploading only stores the file — it isn't attached to the news item
  // until the surrounding form is actually submitted. Shown right after a
  // local change so that step isn't easy to miss.
  const [justChanged, setJustChanged] = useState(false);

  async function run(action: () => Promise<NewsImage>) {
    setUploading(true);
    setError(null);
    try {
      onChange(await action());
      setJustChanged(true);
      setUrl('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const handleFile = (file: File) => run(() => adminNewsApi.uploadImage(file));

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 block text-xs font-semibold uppercase tracking-wide text-gray-500">Cover image</label>

      {!image ? (
        <label
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white px-6 py-8 text-center transition hover:border-gray-400 ${
            uploading ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          {uploading ? (
            <Loader2 size={22} className="animate-spin text-gray-400" />
          ) : (
            <Upload size={22} className="text-gray-400" />
          )}
          <span className="text-sm text-gray-600">{uploading ? 'Uploading…' : 'Click to attach a cover image'}</span>
          <span className="text-xs text-gray-400">JPEG, PNG, or WEBP</span>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </label>
      ) : (
        <div className="flex items-start gap-4 rounded-xl border border-gray-200 bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.image_url}
            alt=""
            className="h-24 w-40 shrink-0 rounded-lg border border-gray-100 object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm text-gray-500">
              <ImageIcon size={14} className="shrink-0 text-gray-400" />
              Image attached
            </p>
            <label className="mt-2 inline-block cursor-pointer text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-800">
              Replace
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setJustChanged(true);
            }}
            className="shrink-0 text-gray-400 hover:text-red-600"
          >
            <X size={18} />
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="url"
          placeholder="… or paste an image URL from the web"
          value={url}
          disabled={uploading}
          onChange={(e) => setUrl(e.target.value)}
          className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={uploading || !url.trim()}
          onClick={() => run(() => adminNewsApi.uploadImageFromUrl(url.trim()))}
          className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-gray-400 disabled:opacity-50"
        >
          Fetch
        </button>
      </div>

      {justChanged && !error && (
        <p className="mt-2 text-xs font-medium text-emerald-600">
          {image ? 'Image attached.' : 'Image removed.'} Click Save below to apply it to the event.
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
