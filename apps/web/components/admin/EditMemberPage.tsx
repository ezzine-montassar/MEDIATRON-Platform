'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getAdminResourceConfig, type AdminResourceConfig, type FieldDef } from '@/lib/adminResourceConfigs';
import { ApiError, researchAxesApi, type ResearchAxisApiOut } from '@/lib/api';
import { adminMembersApi } from '@/lib/adminApi';
import { cn } from '@/lib/utils';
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

function draftKey(memberId: string): string {
  return `mediatron:draft:edit-member:lab_head:${memberId}`;
}

function formValueFor(field: FieldDef, item: Record<string, unknown>): string | boolean {
  const raw = item[field.name];
  if (field.type === 'checkbox') return Boolean(raw);
  if (field.type === 'tags') return Array.isArray(raw) ? raw.join(', ') : '';
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

const numOr = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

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

export function EditMemberPage({ memberId }: { memberId: string }) {
  const config = getAdminResourceConfig('members') as AdminResourceConfig;
  const router = useRouter();
  const base = '/lab-head';
  const key = draftKey(memberId);

  const [form, setForm] = useState<Record<string, string | boolean> | null>(null);
  const [photo, setPhoto] = useState<MemberPhoto | null>(null);
  const [memberLabel, setMemberLabel] = useState('');
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [axes, setAxes] = useState<ResearchAxisApiOut[]>([]);
  const [selectedAxisIds, setSelectedAxisIds] = useState<string[]>([]);

  useEffect(() => {
    researchAxesApi.list().then(setAxes).catch(() => setAxes([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    config.api
      .get(memberId)
      .then((item) => {
        if (cancelled) return;
        const record = item as unknown as Record<string, unknown>;
        setMemberLabel(`${record.first_name ?? ''} ${record.last_name ?? ''}`.trim());
        setSelectedAxisIds(Array.isArray(record.axis_ids) ? (record.axis_ids as string[]) : []);

        const photoMediaId = record.photo_media_id;
        const photoUrl = record.photo_url;
        setPhoto(
          typeof photoMediaId === 'string' && typeof photoUrl === 'string'
            ? {
                photo_media_id: photoMediaId,
                photo_url: photoUrl,
                position_x: numOr(record.photo_position_x, 50),
                position_y: numOr(record.photo_position_y, 50),
                zoom: numOr(record.photo_zoom, 1),
              }
            : null,
        );

        const fetched: Record<string, string | boolean> = {};
        for (const field of config.fields) fetched[field.name] = formValueFor(field, record);

        const saved = window.localStorage.getItem(key);
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as Record<string, string | boolean>;
            setForm(parsed);
            setRestored(true);
            return;
          } catch {
            // ignore malformed draft
          }
        }
        setForm(fetched);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
        else setError(err instanceof ApiError ? err.message : 'Loading error.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  function updateField(name: string, value: string | boolean) {
    setForm((f) => {
      const next = { ...(f ?? {}), [name]: value };
      window.localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }

  function discardDraft() {
    window.localStorage.removeItem(key);
    setRestored(false);
    config.api.get(memberId).then((item) => {
      const record = item as unknown as Record<string, unknown>;
      const fetched: Record<string, string | boolean> = {};
      for (const field of config.fields) fetched[field.name] = formValueFor(field, record);
      setForm(fetched);
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = buildPayload(config, form);
      // Always sent (even as null) so removing a member's photo clears it.
      payload.photo_media_id = photo?.photo_media_id ?? null;
      payload.photo_position_x = photo?.position_x ?? 50;
      payload.photo_position_y = photo?.position_y ?? 50;
      payload.photo_zoom = photo?.zoom ?? 1;
      await Promise.all([config.api.update(memberId, payload), adminMembersApi.setAxes(memberId, selectedAxisIds)]);
      window.localStorage.removeItem(key);
      router.push(`${base}/members`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
      setSubmitting(false);
    }
  }

  function toggleAxis(axisId: string) {
    setSelectedAxisIds((prev) => (prev.includes(axisId) ? prev.filter((id) => id !== axisId) : [...prev, axisId]));
  }

  return (
    <div className={FORM_PAGE_CLASS}>
      <FormHero
        accent={config.accent}
        icon={config.icon}
        title={`Edit ${config.singular}${memberLabel ? ` — ${memberLabel}` : ''}`}
        subtitle="Your progress is saved automatically if you leave this page."
        backHref={`${base}/members`}
        backLabel="Back to members"
      />

      {notFound ? (
        <p className="mt-6 text-sm text-red-600">This member could not be found.</p>
      ) : (
        <>
          {restored && <DraftBanner accent={config.accent} onDiscard={discardDraft} />}
          {error && <ErrorBanner message={error} />}

          {!form ? (
            <p className="mt-6 text-sm text-gray-500">Loading...</p>
          ) : (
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

              {axes.length > 0 && (
                <div className="border-t border-gray-100 pt-5">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500">Research axes</label>
                  <div className="flex flex-wrap gap-2">
                    {axes.map((axis) => {
                      const selected = selectedAxisIds.includes(axis.id);
                      return (
                        <button
                          key={axis.id}
                          type="button"
                          onClick={() => toggleAxis(axis.id)}
                          className={cn(
                            'rounded-full border px-3 py-1.5 text-sm transition',
                            selected ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-gray-200 text-gray-600 hover:border-gray-300',
                          )}
                        >
                          {axis.short_title ?? axis.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <Link href={`${base}/members`} className={GHOST_BUTTON_CLASS}>
                  Cancel
                </Link>
                <button type="submit" disabled={submitting} className={primaryButtonClass(config.accent)}>
                  {submitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
