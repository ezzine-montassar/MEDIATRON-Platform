'use client';

import { useRef, useState } from 'react';
import { Crop, Loader2, Upload, User } from 'lucide-react';
import { membersApi, ApiError, type MemberPhotoApiOut } from '@/lib/api';
import { photoFrameStyle } from './InitialsAvatar';
import { MemberPhotoAdjuster } from './MemberPhotoAdjuster';

export type MemberPhoto = {
  photo_media_id: string;
  photo_url: string;
  // Facebook-style non-destructive framing of photo_url — see InitialsAvatar.
  // A fresh upload starts at 50 / 50 / 1 (plain cover).
  position_x: number;
  position_y: number;
  zoom: number;
};

const FRESH_FRAME = { position_x: 50, position_y: 50, zoom: 1 } as const;

// Used both on the member's own dashboard profile page and on the
// lab_head's Add/Edit member admin forms — uploads straight to
// POST /members/photo and lifts the result to the parent form, which sends
// photo_media_id (+ the framing numbers) along with the rest of the profile.
export function MemberPhotoField({
  photo,
  onChange,
}: {
  photo: MemberPhoto | null;
  onChange: (photo: MemberPhoto | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  // Uploading only stores the file — it isn't attached to the profile until
  // the surrounding form is actually submitted. Shown right after a local
  // change so that step isn't easy to miss; clears itself on next mount
  // (i.e. once the page is reloaded after a real save).
  const [justChanged, setJustChanged] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const result: MemberPhotoApiOut = await membersApi.uploadPhoto(file);
      onChange({ ...result, ...FRESH_FRAME });
      setJustChanged(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div>
      <span className="mb-2 block font-mono text-label uppercase tracking-wider text-muted-foreground">Photo</span>
      <div className="flex items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo.photo_url}
              alt=""
              className="h-full w-full object-cover"
              style={photoFrameStyle(photo.position_x, photo.position_y, photo.zoom)}
            />
          ) : (
            <User size={28} className="text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="focus-ring inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-body-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploading ? 'Uploading...' : photo ? 'Replace photo' : 'Upload photo'}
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
            {photo && (
              <button
                type="button"
                onClick={() => setAdjusting(true)}
                className="focus-ring inline-flex w-fit items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-body-sm font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
              >
                <Crop size={14} /> Adjust
              </button>
            )}
          </div>
          {photo && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setJustChanged(true);
              }}
              className="text-body-sm text-muted-foreground hover:text-red-600"
            >
              Remove photo
            </button>
          )}
        </div>
      </div>
      {justChanged && !error && (
        <p className="mt-2 text-body-sm text-primary">
          {photo ? 'Photo updated.' : 'Photo removed.'} Click Save below to apply it to your profile.
        </p>
      )}
      {error && <p className="mt-2 text-body-sm text-red-600">{error}</p>}

      {adjusting && photo && (
        <MemberPhotoAdjuster
          photoUrl={photo.photo_url}
          positionX={photo.position_x}
          positionY={photo.position_y}
          zoom={photo.zoom}
          onCancel={() => setAdjusting(false)}
          onSave={(frame) => {
            onChange({
              ...photo,
              position_x: frame.positionX,
              position_y: frame.positionY,
              zoom: frame.zoom,
            });
            setJustChanged(true);
            setAdjusting(false);
          }}
        />
      )}
    </div>
  );
}
