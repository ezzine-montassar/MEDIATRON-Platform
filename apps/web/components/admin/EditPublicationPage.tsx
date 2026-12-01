'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { publicationsApi, ApiError, type PublicationApiOut } from '@/lib/api';
import { FormHero, DraftBanner, ErrorBanner, formSurface, primaryButtonClass, type FormSurface } from './ui/FormChrome';
import { PUBLICATION_FORM_BASE_PATH, type PublicationFormRole } from './AddPublicationPage';
import { PublicationFields, emptyPublicationForm, type PublicationFormState } from './ui/PublicationFields';
import { PublicationAttachmentField, publicationAttachmentFromApi, type PublicationAttachment } from './ui/PublicationAttachmentField';
import { ResourceImageField, type ResourceImage } from './ui/ResourceImageField';

const ACCENT = 'cyan' as const;

function draftKey(role: PublicationFormRole, publicationId: string): string {
  return `mediatron:draft:edit-publication:${role}:${publicationId}`;
}

function formStateFor(item: PublicationApiOut): PublicationFormState {
  return {
    type: item.type,
    title: item.title,
    doi: item.doi ?? '',
    publication_date: item.publication_date ?? '',
    oa_url: item.oa_url ?? '',
    abstract: item.abstract ?? '',
    journal_name: item.journal_name ?? '',
    volume: item.volume ?? '',
    impact_factor: item.impact_factor?.toString() ?? '',
    quartile: item.quartile ?? '',
    indexation: item.indexation ?? '',
    conference_name: item.conference_name ?? '',
    editors: item.editors ?? '',
    publisher_link: item.publisher_link ?? '',
    edition: item.edition ?? '',
    isbn_issn: item.isbn_issn ?? '',
    classification: item.classification ?? '',
    publisher: item.publisher ?? '',
    book_year: item.book_year?.toString() ?? '',
  };
}

export function EditPublicationPage({ role, itemId }: { role: PublicationFormRole; itemId: string }) {
  const router = useRouter();
  const base = PUBLICATION_FORM_BASE_PATH[role];
  const key = draftKey(role, itemId);
  const surface: FormSurface = role === 'member' ? 'member' : 'admin';
  const s = formSurface(surface);

  // GET /publications/{id} only returns confirmed rows, but a member may also
  // reach a still-unreviewed publication-discovery find (pending_add) or a
  // legacy rejected row — those only surface via /publications/mine, so load
  // from there for the member variant.
  function fetchItem(): Promise<PublicationApiOut | null> {
    return role === 'member'
      ? publicationsApi.mine().then((list) => list.find((p) => p.id === itemId) ?? null)
      : publicationsApi.get(itemId);
  }

  const [form, setForm] = useState<PublicationFormState | null>(null);
  const [attachment, setAttachment] = useState<PublicationAttachment | null>(null);
  const [coverImage, setCoverImage] = useState<ResourceImage | null>(null);
  const [itemLabel, setItemLabel] = useState('');
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchItem()
      .then((item) => {
        if (cancelled) return;
        if (!item) {
          setNotFound(true);
          return;
        }
        setItemLabel(item.title);
        const fetched = formStateFor(item);
        const fetchedAttachment = publicationAttachmentFromApi(item);
        // Only preload the standalone cover-image field when there's no PDF
        // driving it — otherwise the attachment field owns the cover, and
        // this field is just the "override" (same as AddPublicationPage).
        setCoverImage(
          !fetchedAttachment && item.cover_image_media_id && item.cover_image_url
            ? { media_id: item.cover_image_media_id, url: item.cover_image_url }
            : null,
        );

        const saved = window.localStorage.getItem(key);
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as { form?: PublicationFormState; attachment?: PublicationAttachment | null };
            setForm({ ...fetched, ...(parsed.form ?? {}) });
            setAttachment(parsed.attachment !== undefined ? parsed.attachment : fetchedAttachment);
            setRestored(true);
            return;
          } catch {
            // ignore malformed draft
          }
        }
        setForm(fetched);
        setAttachment(fetchedAttachment);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'Loading error.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  function persist(nextForm: PublicationFormState, nextAttachment: PublicationAttachment | null) {
    window.localStorage.setItem(key, JSON.stringify({ form: nextForm, attachment: nextAttachment }));
  }

  function updateField(name: keyof PublicationFormState, value: string) {
    setForm((f) => {
      const next = { ...(f ?? emptyPublicationForm()), [name]: value };
      persist(next, attachment);
      return next;
    });
  }

  function handleAttach(next: PublicationAttachment) {
    setAttachment(next);
    if (form) persist(form, next);
  }
  function handleRemoveAttachment() {
    setAttachment(null);
    if (form) persist(form, null);
  }

  function discardDraft() {
    window.localStorage.removeItem(key);
    setRestored(false);
    fetchItem().then((item) => {
      if (item) {
        setForm(formStateFor(item));
        setAttachment(publicationAttachmentFromApi(item));
      }
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { ...form };
      if (form.impact_factor) payload.impact_factor = Number(form.impact_factor);
      else delete payload.impact_factor;
      if (form.book_year) payload.book_year = Number(form.book_year);
      else delete payload.book_year;
      for (const k of Object.keys(payload)) {
        if (payload[k] === '') delete payload[k];
      }
      delete payload.type; // type isn't editable after creation
      payload.file_media_id = attachment?.file_media_id ?? null;
      // Explicit cover image wins; fall back to the PDF's page-1 render.
      payload.cover_image_media_id = coverImage?.media_id ?? attachment?.cover_image_media_id ?? null;

      await publicationsApi.update(itemId, payload);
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
        title={`Edit publication${itemLabel ? ` — ${itemLabel}` : ''}`}
        subtitle="Your progress is saved automatically if you leave this page."
        backHref={`${base}/publications`}
        backLabel="Back to publications"
        surface={surface}
      />

      {notFound ? (
        <p className={`mt-6 ${surface === 'member' ? 'text-body-sm' : 'text-sm'} text-red-600`}>
          This publication could not be found.
        </p>
      ) : (
        <>
          {restored && <DraftBanner accent={ACCENT} onDiscard={discardDraft} surface={surface} />}
          {error && <ErrorBanner message={error} surface={surface} />}

          {!form ? (
            <p className={`mt-6 ${surface === 'member' ? 'text-body-sm text-muted-foreground' : 'text-sm text-gray-500'}`}>
              Loading...
            </p>
          ) : (
            <form onSubmit={handleSubmit} className={s.card}>
              <PublicationFields form={form} onChange={updateField} accent={ACCENT} typeLocked surface={surface} />

              <PublicationAttachmentField
                attachment={attachment}
                onAttach={handleAttach}
                onRemove={handleRemoveAttachment}
                onApplyTitle={(title) => updateField('title', title)}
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

              <div className={`flex justify-end gap-3 ${s.divider} pt-5`}>
                <Link href={`${base}/publications`} className={s.ghostButton}>
                  Cancel
                </Link>
                <button type="submit" disabled={submitting} className={primaryButtonClass(ACCENT, surface)}>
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
