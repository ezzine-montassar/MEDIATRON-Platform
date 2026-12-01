'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { publicationsApi, membersApi, ApiError } from '@/lib/api';
import { FormHero, DraftBanner, ErrorBanner, formSurface, primaryButtonClass, type FormSurface } from './ui/FormChrome';
import {
  PublicationFields,
  PublicationAuthorsFields,
  emptyPublicationForm,
  type PublicationFormState,
  type AuthorDraft,
} from './ui/PublicationFields';
import { PublicationAttachmentField, type PublicationAttachment } from './ui/PublicationAttachmentField';
import { ResourceImageField, type ResourceImage } from './ui/ResourceImageField';

const ACCENT = 'cyan' as const;

// 'member' reuses this exact form from their own dashboard so the add/edit
// experience matches the Lab Head's — same fields, same page chrome, and (like
// the Lab Head) a member's publication is published straight away, no review.
export type PublicationFormRole = 'admin' | 'lab_head' | 'member';

export const PUBLICATION_FORM_BASE_PATH: Record<PublicationFormRole, string> = {
  admin: '/admin',
  lab_head: '/lab-head',
  member: '/dashboard',
};

function draftKey(role: PublicationFormRole): string {
  return `mediatron:draft:add-publication:${role}`;
}

export function AddPublicationPage({ role }: { role: PublicationFormRole }) {
  const router = useRouter();
  const base = PUBLICATION_FORM_BASE_PATH[role];
  const key = draftKey(role);
  // The Member dashboard is theme-token driven (follows light/dark); the
  // Admin / Lab Head workspace is a fixed light theme.
  const surface: FormSurface = role === 'member' ? 'member' : 'admin';
  const s = formSurface(surface);

  const [form, setForm] = useState<PublicationFormState>(emptyPublicationForm());
  const [authors, setAuthors] = useState<AuthorDraft[]>([]);
  const [attachment, setAttachment] = useState<PublicationAttachment | null>(null);
  const [coverImage, setCoverImage] = useState<ResourceImage | null>(null);
  const [memberOptions, setMemberOptions] = useState<{ id: string; name: string }[]>([]);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    membersApi.list().then((members) =>
      setMemberOptions(members.map((m) => ({ id: m.id, name: `${m.first_name} ${m.last_name}` }))),
    );
    const saved = window.localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as {
          form: PublicationFormState;
          authors: AuthorDraft[];
          attachment?: PublicationAttachment | null;
        };
        if (parsed.form && (parsed.form.title || (parsed.authors ?? []).length > 0)) {
          setForm({ ...emptyPublicationForm(), ...parsed.form });
          setAuthors(parsed.authors ?? []);
          setAttachment(parsed.attachment ?? null);
          setRestored(true);
        }
      } catch {
        // ignore malformed draft
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function persist(nextForm: PublicationFormState, nextAuthors: AuthorDraft[], nextAttachment = attachment) {
    window.localStorage.setItem(key, JSON.stringify({ form: nextForm, authors: nextAuthors, attachment: nextAttachment }));
  }

  function updateField(name: keyof PublicationFormState, value: string) {
    setForm((f) => {
      const next = { ...f, [name]: value };
      persist(next, authors);
      return next;
    });
  }

  function addAuthorRow(internal: boolean) {
    setAuthors((a) => {
      const next = [...a, internal ? { is_internal: true } : { is_internal: false }];
      persist(form, next);
      return next;
    });
  }
  function updateAuthorRow(index: number, patch: Partial<AuthorDraft>) {
    setAuthors((a) => {
      const next = a.map((row, i) => (i === index ? { ...row, ...patch } : row));
      persist(form, next);
      return next;
    });
  }
  function removeAuthorRow(index: number) {
    setAuthors((a) => {
      const next = a.filter((_, i) => i !== index);
      persist(form, next);
      return next;
    });
  }
  function addAuthorWithName(name: string) {
    setAuthors((a) => {
      if (a.some((row) => !row.is_internal && row.external_name === name)) return a;
      const next = [...a, { is_internal: false, external_name: name }];
      persist(form, next);
      return next;
    });
  }

  function handleAttach(next: PublicationAttachment) {
    setAttachment(next);
    persist(form, authors, next);
  }
  function handleRemoveAttachment() {
    setAttachment(null);
    persist(form, authors, null);
  }

  function discardDraft() {
    window.localStorage.removeItem(key);
    setForm(emptyPublicationForm());
    setAuthors([]);
    setAttachment(null);
    setRestored(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { ...form, authors };
      if (form.impact_factor) payload.impact_factor = Number(form.impact_factor);
      else delete payload.impact_factor;
      if (form.book_year) payload.book_year = Number(form.book_year);
      else delete payload.book_year;
      for (const k of Object.keys(payload)) {
        if (payload[k] === '') delete payload[k];
      }
      if (attachment) {
        payload.file_media_id = attachment.file_media_id;
        if (attachment.cover_image_media_id) payload.cover_image_media_id = attachment.cover_image_media_id;
      }
      // A cover image chosen explicitly wins over the PDF's page-1 render.
      if (coverImage) payload.cover_image_media_id = coverImage.media_id;
      await publicationsApi.create(payload);
      window.localStorage.removeItem(key);
      router.push(`${base}/publications`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
      setSubmitting(false);
    }
  }

  return (
    <div className={s.page}>
      <FormHero
        accent={ACCENT}
        icon={BookOpen}
        title="Add publication"
        subtitle="Fill in as much as you have — your progress is saved automatically if you leave this page."
        backHref={`${base}/publications`}
        backLabel="Back to publications"
        surface={surface}
      />

      {restored && <DraftBanner accent={ACCENT} onDiscard={discardDraft} surface={surface} />}
      {error && <ErrorBanner message={error} surface={surface} />}

      <form onSubmit={handleSubmit} className={s.card}>
        <PublicationFields form={form} onChange={updateField} accent={ACCENT} typeLocked={false} surface={surface} />

        <PublicationAttachmentField
          attachment={attachment}
          onAttach={(next, suggestion) => {
            handleAttach(next);
            if (suggestion.title && !form.title) updateField('title', suggestion.title);
          }}
          onRemove={handleRemoveAttachment}
          onApplyTitle={(title) => updateField('title', title)}
          onApplyAuthor={addAuthorWithName}
          surface={surface}
        />

        <ResourceImageField
          label="Cover image (optional — overrides the PDF's first page)"
          image={coverImage}
          onChange={setCoverImage}
          uploadFile={(f) =>
            publicationsApi
              .uploadCoverImage(f)
              .then((r) => ({ media_id: r.cover_image_media_id, url: r.cover_image_url }))
          }
          uploadFromUrl={(u) =>
            publicationsApi
              .uploadCoverImageFromUrl(u)
              .then((r) => ({ media_id: r.cover_image_media_id, url: r.cover_image_url }))
          }
          surface={surface}
        />

        <PublicationAuthorsFields
          authors={authors}
          memberOptions={memberOptions}
          accent={ACCENT}
          onAdd={addAuthorRow}
          onUpdate={updateAuthorRow}
          onRemove={removeAuthorRow}
          surface={surface}
        />

        <div className={`flex justify-end gap-3 ${s.divider} pt-5`}>
          <Link href={`${base}/publications`} className={s.ghostButton}>
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className={primaryButtonClass(ACCENT, surface)}>
            {submitting ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
