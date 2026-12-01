'use client';

import { useRef, useState } from 'react';
import { ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { formSurface, type FormSurface } from './FormChrome';

export type ResourceImage = { media_id: string; url: string };

/**
 * Cover-image picker for the admin resource forms — a file dropzone **plus**
 * a "paste an image URL from the web" field (the server downloads it,
 * SSRF-guarded). Generic over the resource: the caller passes `uploadFile` /
 * `uploadFromUrl` adapters that normalise each endpoint's response to
 * `{ media_id, url }`. Used for Projects and Publications; News keeps its own
 * NewsImageField (which gained the same URL input) so its link-preview flow
 * stays intact.
 */
export function ResourceImageField({
  label,
  image,
  onChange,
  uploadFile,
  uploadFromUrl,
  surface = 'admin',
}: {
  label: string;
  image: ResourceImage | null;
  onChange: (image: ResourceImage | null) => void;
  uploadFile: (file: File) => Promise<ResourceImage>;
  uploadFromUrl: (url: string) => Promise<ResourceImage>;
  surface?: FormSurface;
}) {
  const s = formSurface(surface);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [justChanged, setJustChanged] = useState(false);

  async function run(action: () => Promise<ResourceImage>) {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
      setJustChanged(true);
      setUrl('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className={s.panel}>
      <label className={`mb-3 block ${s.panelLabel}`}>{label}</label>

      {!image ? (
        <label className={`${s.dropzone} ${busy ? 'pointer-events-none opacity-60' : ''}`}>
          {busy ? (
            <Loader2 size={22} className={`animate-spin ${s.dropzoneIcon}`} />
          ) : (
            <Upload size={22} className={s.dropzoneIcon} />
          )}
          <span className={s.dropzoneText}>{busy ? 'Working…' : 'Click to upload an image'}</span>
          <span className={s.dropzoneHint}>JPEG, PNG, or WEBP</span>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) run(() => uploadFile(file));
            }}
          />
        </label>
      ) : (
        <div className={s.filePill}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt=""
            className={`h-24 w-40 shrink-0 rounded-lg border object-cover ${
              surface === 'member' ? 'border-border' : 'border-gray-100'
            }`}
          />
          <div className="min-w-0 flex-1">
            <p className={`flex items-center gap-1.5 ${surface === 'member' ? 'text-body-sm text-muted-foreground' : 'text-sm text-gray-500'}`}>
              <ImageIcon size={14} className={`shrink-0 ${s.dropzoneIcon}`} />
              Image attached
            </p>
            <label className={`mt-2 inline-block cursor-pointer ${s.quietLink}`}>
              Replace
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) run(() => uploadFile(file));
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
            className={s.removeButton}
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
          disabled={busy}
          onChange={(e) => setUrl(e.target.value)}
          className={
            surface === 'member'
              ? 'focus-ring flex-1 rounded-md border border-border bg-background px-3 py-2 text-body-sm text-foreground placeholder:text-muted-foreground'
              : 'flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm'
          }
        />
        <button
          type="button"
          disabled={busy || !url.trim()}
          onClick={() => run(() => uploadFromUrl(url.trim()))}
          className={
            surface === 'member'
              ? 'focus-ring rounded-md border border-border px-4 py-2 text-body-sm font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-50'
              : 'rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-gray-400 disabled:opacity-50'
          }
        >
          Fetch
        </button>
      </div>

      {justChanged && !error && (
        <p className={s.successText}>
          {image ? 'Image attached.' : 'Image removed.'} Click Save below to apply it.
        </p>
      )}
      {error && <p className={s.errorText}>{error}</p>}
    </div>
  );
}
