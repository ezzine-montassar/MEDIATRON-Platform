'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getAdminResourceConfig, type AdminResourceConfig, type FieldDef } from '@/lib/adminResourceConfigs';
import { membersApi, ApiError } from '@/lib/api';
import { adminProjectsApi } from '@/lib/adminApi';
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
import { NewsImageField, type NewsImage } from './ui/NewsImageField';
import { NewsLinkPreviewField, type NewsDocument } from './ui/NewsLinkPreviewField';
import { PartnerLogoField, type PartnerLogo } from './ui/PartnerLogoField';
import { PartnerSocialLinksField } from './ui/PartnerSocialLinksField';
import { ResourceImageField, type ResourceImage } from './ui/ResourceImageField';

function draftKey(resourceKey: string, role: 'admin' | 'lab_head'): string {
  return `mediatron:draft:add-${resourceKey}:${role}`;
}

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

export function AddResourcePage({ resourceKey, role }: { resourceKey: string; role: 'admin' | 'lab_head' }) {
  const config = getAdminResourceConfig(resourceKey) as AdminResourceConfig;
  const router = useRouter();
  const base = role === 'admin' ? '/admin' : '/lab-head';
  const key = draftKey(resourceKey, role);
  const needsMemberSelect = useMemo(() => config.fields.some((f) => f.type === 'member-select'), [config]);
  const isNews = config.key === 'events';
  const isPartners = config.key === 'partners';
  const isProjects = config.key === 'projects';

  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [image, setImage] = useState<NewsImage | null>(null);
  const [projectImage, setProjectImage] = useState<ResourceImage | null>(null);
  const [newsDocument, setNewsDocument] = useState<NewsDocument | null>(null);
  const [logo, setLogo] = useState<PartnerLogo | null>(null);
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [memberOptions, setMemberOptions] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (needsMemberSelect) {
      membersApi
        .list()
        .then((members) => setMemberOptions(members.map((m) => ({ id: m.id, name: `${m.first_name} ${m.last_name}` }))));
    }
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
  }, [resourceKey]);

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
      await config.api.create(payload);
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
        title={`Add ${config.singular}`}
        subtitle={
          role === 'admin'
            ? 'This will be submitted to the lab head for approval.'
            : 'Fill in as much as you have — your progress is saved automatically if you leave this page.'
        }
        backHref={`${base}/${resourceKey}`}
        backLabel={`Back to ${config.label.toLowerCase()}`}
      />

      {restored && <DraftBanner accent={config.accent} onDiscard={discardDraft} />}
      {error && <ErrorBanner message={error} />}

      <form onSubmit={handleSubmit} className={FORM_CARD_CLASS}>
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
          </>
        )}
        {isPartners && (
          <>
            <PartnerLogoField logo={logo} onChange={setLogo} />
            <PartnerSocialLinksField links={socialLinks} onChange={setSocialLinks} />
          </>
        )}
        {isProjects && (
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
    </div>
  );
}
