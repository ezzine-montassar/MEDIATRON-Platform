'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getAdminResourceConfig, type AdminResourceConfig, type FieldDef } from '@/lib/adminResourceConfigs';
import { membersApi, ApiError } from '@/lib/api';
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
import { NewsImageField, type NewsImage } from './ui/NewsImageField';
import { NewsLinkPreviewField, type NewsDocument } from './ui/NewsLinkPreviewField';
import { NewsAttachmentsField } from './ui/NewsAttachmentsField';
import { PartnerLogoField, type PartnerLogo } from './ui/PartnerLogoField';
import { PartnerSocialLinksField } from './ui/PartnerSocialLinksField';
import { ProjectDeliverablesField } from './ui/ProjectDeliverablesField';
import { ProjectMembersField } from './ui/ProjectMembersField';
import { ProjectPublicationsField } from './ui/ProjectPublicationsField';
import { ResourceImageField, type ResourceImage } from './ui/ResourceImageField';
import { adminProjectsApi } from '@/lib/adminApi';
import type { NewsAttachmentApiOut, ProjectDeliverableApiOut, LinkedPublicationApiOut } from '@/lib/adminApi';

function draftKey(resourceKey: string, role: 'admin' | 'lab_head', itemId: string): string {
  return `mediatron:draft:edit-${resourceKey}:${role}:${itemId}`;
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

export function EditResourcePage({
  resourceKey,
  role,
  itemId,
}: {
  resourceKey: string;
  role: 'admin' | 'lab_head';
  itemId: string;
}) {
  const config = getAdminResourceConfig(resourceKey) as AdminResourceConfig;
  const router = useRouter();
  const base = role === 'admin' ? '/admin' : '/lab-head';
  const key = draftKey(resourceKey, role, itemId);
  const needsMemberSelect = useMemo(() => config.fields.some((f) => f.type === 'member-select'), [config]);
  const isMembers = config.key === 'members';
  const isNews = config.key === 'events';
  const isPartners = config.key === 'partners';
  const isProjects = config.key === 'projects';

  const [form, setForm] = useState<Record<string, string | boolean> | null>(null);
  const [photo, setPhoto] = useState<MemberPhoto | null>(null);
  const [image, setImage] = useState<NewsImage | null>(null);
  const [newsDocument, setNewsDocument] = useState<NewsDocument | null>(null);
  const [attachments, setAttachments] = useState<NewsAttachmentApiOut[]>([]);
  const [logo, setLogo] = useState<PartnerLogo | null>(null);
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});
  const [projectDeliverables, setProjectDeliverables] = useState<ProjectDeliverableApiOut[]>([]);
  const [projectMemberIds, setProjectMemberIds] = useState<string[]>([]);
  const [projectPublications, setProjectPublications] = useState<LinkedPublicationApiOut[]>([]);
  const [projectImage, setProjectImage] = useState<ResourceImage | null>(null);
  const [itemLabel, setItemLabel] = useState('');
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [memberOptions, setMemberOptions] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (needsMemberSelect || isProjects) {
      membersApi
        .list()
        .then((members) => setMemberOptions(members.map((m) => ({ id: m.id, name: `${m.first_name} ${m.last_name}` }))));
    }

    let cancelled = false;
    config.api
      .get(itemId)
      .then((item) => {
        if (cancelled) return;
        const record = item as unknown as Record<string, unknown>;
        setItemLabel(
          config.titleField === '__fullname'
            ? `${record.first_name ?? ''} ${record.last_name ?? ''}`.trim()
            : String(record[config.titleField] ?? ''),
        );

        const fetched: Record<string, string | boolean> = {};
        for (const field of config.fields) fetched[field.name] = formValueFor(field, record);
        if (isMembers) {
          const photoMediaId = record.photo_media_id as string | null | undefined;
          const photoUrl = record.photo_url as string | null | undefined;
          setPhoto(
            photoMediaId && photoUrl
              ? {
                  photo_media_id: photoMediaId,
                  photo_url: photoUrl,
                  position_x: numOr(record.photo_position_x, 50),
                  position_y: numOr(record.photo_position_y, 50),
                  zoom: numOr(record.photo_zoom, 1),
                }
              : null,
          );
        }
        if (isNews) {
          const imageMediaId = record.image_media_id as string | null | undefined;
          const imageUrl = record.image_url as string | null | undefined;
          setImage(imageMediaId && imageUrl ? { image_media_id: imageMediaId, image_url: imageUrl } : null);

          const documentMediaId = record.document_media_id as string | null | undefined;
          const documentUrl = record.document_url as string | null | undefined;
          setNewsDocument(
            documentMediaId && documentUrl
              ? {
                  document_media_id: documentMediaId,
                  document_url: documentUrl,
                  original_filename: (record.document_original_filename as string | null | undefined) ?? null,
                }
              : null,
          );
          setAttachments((record.attachments as NewsAttachmentApiOut[] | undefined) ?? []);

          // source_url/source_name left config.fields (see
          // adminResourceConfigs.ts) so the generic loop above no longer
          // seeds them — fill them in here instead.
          fetched.source_url = (record.source_url as string | null | undefined) ?? '';
          fetched.source_name = (record.source_name as string | null | undefined) ?? '';
        }
        if (isPartners) {
          const logoMediaId = record.logo_media_id as string | null | undefined;
          const logoUrl = record.logo_url as string | null | undefined;
          setLogo(logoMediaId && logoUrl ? { logo_media_id: logoMediaId, logo_url: logoUrl } : null);
          setSocialLinks((record.social_links as Record<string, string> | null | undefined) ?? {});
        }
        if (isProjects) {
          setProjectDeliverables((record.deliverables as ProjectDeliverableApiOut[] | undefined) ?? []);
          const members = (record.members as { id: string }[] | undefined) ?? [];
          setProjectMemberIds(members.map((m) => m.id));
          setProjectPublications((record.publications as LinkedPublicationApiOut[] | undefined) ?? []);
          const imageMediaId = record.image_media_id as string | null | undefined;
          const imageUrl = record.image_url as string | null | undefined;
          setProjectImage(imageMediaId && imageUrl ? { media_id: imageMediaId, url: imageUrl } : null);
        }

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
  }, [resourceKey, itemId]);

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
    config.api.get(itemId).then((item) => {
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
      if (isMembers) {
        payload.photo_media_id = photo?.photo_media_id ?? null;
        payload.photo_position_x = photo?.position_x ?? 50;
        payload.photo_position_y = photo?.position_y ?? 50;
        payload.photo_zoom = photo?.zoom ?? 1;
      }
      if (isNews) {
        payload.image_media_id = image?.image_media_id ?? null;
        payload.document_media_id = newsDocument?.document_media_id ?? null;
        payload.source_url = (form.source_url as string) || null;
        payload.source_name = (form.source_name as string) || null;
      }
      if (isPartners) {
        payload.logo_media_id = logo?.logo_media_id ?? null;
        payload.social_links = socialLinks;
      }
      if (isProjects) {
        payload.image_media_id = projectImage?.media_id ?? null;
      }
      await config.api.update(itemId, payload);
      window.localStorage.removeItem(key);
      router.push(`${base}/${resourceKey}`);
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
        title={`Edit ${config.singular}${itemLabel ? ` — ${itemLabel}` : ''}`}
        subtitle={
          role === 'admin'
            ? 'Changes will be submitted to the lab head for approval.'
            : 'Your progress is saved automatically if you leave this page.'
        }
        backHref={`${base}/${resourceKey}`}
        backLabel={`Back to ${config.label.toLowerCase()}`}
      />

      {notFound ? (
        <p className="mt-6 text-sm text-red-600">This {config.singular} could not be found.</p>
      ) : (
        <>
          {restored && <DraftBanner accent={config.accent} onDiscard={discardDraft} />}
          {error && <ErrorBanner message={error} />}

          {!form ? (
            <p className="mt-6 text-sm text-gray-500">Loading...</p>
          ) : (
            <form onSubmit={handleSubmit} className={FORM_CARD_CLASS}>
              {isMembers && <MemberPhotoField photo={photo} onChange={setPhoto} />}
              {isNews && (
                <>
                  <NewsImageField image={image} onChange={setImage} />
                  <NewsLinkPreviewField
                    sourceUrl={(form.source_url as string) ?? ''}
                    sourceName={(form.source_name as string) ?? ''}
                    onSourceUrlChange={(v) => updateField('source_url', v)}
                    onSourceNameChange={(v) => updateField('source_name', v)}
                    onApplyTitle={(t) => updateField('title', t)}
                    onApplyExcerpt={(t) => updateField('excerpt', t)}
                    onApplySourceName={(t) => updateField('source_name', t)}
                    onApplyImage={setImage}
                    onApplyDocument={setNewsDocument}
                  />
                  <NewsAttachmentsField newsId={itemId} attachments={attachments} onChange={setAttachments} />
                </>
              )}
              {isPartners && (
                <>
                  <PartnerLogoField logo={logo} onChange={setLogo} />
                  <PartnerSocialLinksField links={socialLinks} onChange={setSocialLinks} />
                </>
              )}
              {isProjects && (
                <>
                  <ResourceImageField
                    label="Cover image"
                    image={projectImage}
                    onChange={setProjectImage}
                    uploadFile={(f) =>
                      adminProjectsApi.uploadImage(f).then((r) => ({ media_id: r.image_media_id, url: r.image_url }))
                    }
                    uploadFromUrl={(u) =>
                      adminProjectsApi
                        .uploadImageFromUrl(u)
                        .then((r) => ({ media_id: r.image_media_id, url: r.image_url }))
                    }
                  />
                  <ProjectMembersField
                    projectId={itemId}
                    memberIds={projectMemberIds}
                    memberOptions={memberOptions}
                    onChange={setProjectMemberIds}
                  />
                  <ProjectPublicationsField
                    projectId={itemId}
                    publications={projectPublications}
                    onChange={setProjectPublications}
                  />
                  <ProjectDeliverablesField
                    projectId={itemId}
                    deliverables={projectDeliverables}
                    onChange={setProjectDeliverables}
                  />
                </>
              )}

              <div className={FIELDS_GRID_CLASS}>
                {config.fields.map((field: FieldDef) => (
                  <FormField
                    key={field.name}
                    field={field}
                    value={form[field.name] ?? (field.type === 'checkbox' ? false : '')}
                    onChange={(value) => updateField(field.name, value)}
                    accent={config.accent}
                    memberOptions={memberOptions}
                  />
                ))}
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                <Link href={`${base}/${resourceKey}`} className={GHOST_BUTTON_CLASS}>
                  Cancel
                </Link>
                <button type="submit" disabled={submitting} className={primaryButtonClass(config.accent)}>
                  {submitting ? 'Saving...' : role === 'admin' ? 'Submit for approval' : 'Save'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
