'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getAdminResourceConfig, type AdminResourceConfig, type FieldDef } from '@/lib/adminResourceConfigs';
import { ApiError } from '@/lib/api';
import {
  FormHero,
  DraftBanner,
  ErrorBanner,
  FORM_PAGE_CLASS,
  FORM_CARD_CLASS,
  FIELDS_GRID_CLASS,
  GHOST_BUTTON_CLASS,
  primaryButtonClass,
} from './ui/FormChrome';
import { FormField } from './ui/FormField';
import { MemberPhotoField, type MemberPhoto } from '@/components/members/MemberPhotoField';

const DRAFT_KEY = 'mediatron:draft:add-member:lab_head';

function buildPayload(config: AdminResourceConfig, form: Record<string, string | boolean>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of config.fields) {
    const value = form[field.name];
    if (value === '' || value === undefined) continue;
    if (field.type === 'number') payload[field.name] = Number(value);
    else if (field.type === 'checkbox') payload[field.name] = Boolean(value);
    else if (field.type === 'tags')
      payload[field.name] = String(value)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    else payload[field.name] = value;
  }
  return payload;
}

export function AddMemberPage() {
  const config = getAdminResourceConfig('members') as AdminResourceConfig;
  const router = useRouter();
  const base = '/lab-head';
  const key = DRAFT_KEY;

  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [photo, setPhoto] = useState<MemberPhoto | null>(null);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Record<string, string | boolean>;
        if (Object.values(parsed).some((v) => v !== '' && v !== false)) {
          setForm(parsed);
          setRestored(true);
        }
      } catch {
        // ignore malformed draft
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateField(name: string, value: string | boolean) {
    setForm((f) => {
      const next = { ...f, [name]: value };
      window.localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }

  function discardDraft() {
    window.localStorage.removeItem(key);
    setForm({});
    setRestored(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = buildPayload(config, form);
      if (photo) {
        payload.photo_media_id = photo.photo_media_id;
        payload.photo_position_x = photo.position_x;
        payload.photo_position_y = photo.position_y;
        payload.photo_zoom = photo.zoom;
      }
      await config.api.create(payload);
      window.localStorage.removeItem(key);
      router.push(`${base}/members`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
      setSubmitting(false);
    }
  }

  return (
    <div className={FORM_PAGE_CLASS}>
      <FormHero
        accent={config.accent}
        icon={config.icon}
        title={`Add ${config.singular}`}
        subtitle="Fill in as much as you have — your progress is saved automatically if you leave this page."
        backHref={`${base}/members`}
        backLabel="Back to members"
      />

      {restored && <DraftBanner accent={config.accent} onDiscard={discardDraft} />}
      {error && <ErrorBanner message={error} />}

      <form onSubmit={handleSubmit} className={FORM_CARD_CLASS}>
        <MemberPhotoField photo={photo} onChange={setPhoto} />

        <div className={FIELDS_GRID_CLASS}>
          {config.fields.map((field: FieldDef) => (
            <FormField
              key={field.name}
              field={field}
              value={form[field.name] ?? (field.type === 'checkbox' ? false : '')}
              onChange={(value) => updateField(field.name, value)}
              accent={config.accent}
            />
          ))}
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
          <Link href={`${base}/members`} className={GHOST_BUTTON_CLASS}>
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className={primaryButtonClass(config.accent)}>
            {submitting ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
