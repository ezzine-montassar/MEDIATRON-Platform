'use client';

import { useRef, useState } from 'react';
import { ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { adminPartnersApi } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';

export type PartnerLogo = { logo_media_id: string; logo_url: string };

// Used on both the Partner Institutions Add and Edit admin forms — uploads
// straight to POST /partners/logo and lifts the result to the parent form,
// which sends logo_media_id along with the rest of the fields on submit.
export function PartnerLogoField({
  logo,
  onChange,
}: {
  logo: PartnerLogo | null;
  onChange: (logo: PartnerLogo | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justChanged, setJustChanged] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const result = await adminPartnersApi.uploadLogo(file);
      onChange(result);
      setJustChanged(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 block text-xs font-semibold uppercase tracking-wide text-gray-500">Logo</label>

      {!logo ? (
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
          <span className="text-sm text-gray-600">{uploading ? 'Uploading…' : 'Click to attach a logo'}</span>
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
            src={logo.logo_url}
            alt=""
            className="h-24 w-40 shrink-0 rounded-lg border border-gray-100 object-contain p-2"
          />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm text-gray-500">
              <ImageIcon size={14} className="shrink-0 text-gray-400" />
              Logo attached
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

      {justChanged && !error && (
        <p className="mt-2 text-xs font-medium text-emerald-600">
          {logo ? 'Logo attached.' : 'Logo removed.'} Click Save below to apply it to the partner.
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
