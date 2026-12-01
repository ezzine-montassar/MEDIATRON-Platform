'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Briefcase, Users } from 'lucide-react';
import { getAdminResourceConfig, type AdminResourceConfig, type FieldDef } from '@/lib/adminResourceConfigs';
import { adminOpportunitiesApi, type OpportunityFormField } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';
import {
  FormHero,
  ErrorBanner,
  FORM_PAGE_CLASS,
  FORM_CARD_CLASS,
  FIELDS_GRID_CLASS,
  GHOST_BUTTON_CLASS,
  primaryButtonClass,
} from '@/components/admin/ui/FormChrome';
import { FormField } from '@/components/admin/ui/FormField';
import { OpportunityFormFieldsEditor } from '@/components/admin/ui/OpportunityFormFieldsEditor';

function formValueFor(field: FieldDef, item: Record<string, unknown>): string | boolean {
  const raw = item[field.name];
  if (field.type === 'checkbox') return Boolean(raw);
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

export default function EditOpportunityPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const config = getAdminResourceConfig('opportunities') as AdminResourceConfig;
  const [form, setForm] = useState<Record<string, string | boolean> | null>(null);
  const [applicationForm, setApplicationForm] = useState<OpportunityFormField[]>([]);
  const [itemLabel, setItemLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminOpportunitiesApi
      .get(params.id)
      .then((item) => {
        if (cancelled) return;
        const record = item as unknown as Record<string, unknown>;
        setItemLabel(String(record.title ?? ''));
        const fetched: Record<string, string | boolean> = {};
        for (const field of config.fields) fetched[field.name] = formValueFor(field, record);
        setForm(fetched);
        setApplicationForm(item.application_form);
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
  }, [params.id]);

  function updateField(name: string, value: string | boolean) {
    setForm((f) => ({ ...(f ?? {}), [name]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { ...form, application_form: applicationForm };
      if (payload.deadline === '') payload.deadline = null;
      await adminOpportunitiesApi.update(params.id, payload);
      router.push('/lab-head/opportunities');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
      setSubmitting(false);
    }
  }

  return (
    <div className={FORM_PAGE_CLASS}>
      <FormHero
        accent="sky"
        icon={Briefcase}
        title={`Edit opportunity${itemLabel ? ` — ${itemLabel}` : ''}`}
        subtitle="Changes to the application form apply to new submissions only."
        backHref="/lab-head/opportunities"
        backLabel="Back to opportunities"
      />

      {notFound ? (
        <p className="mt-6 text-sm text-red-600">This opportunity could not be found.</p>
      ) : (
        <>
          {error && <ErrorBanner message={error} />}

          {!form ? (
            <p className="mt-6 text-sm text-gray-500">Loading...</p>
          ) : (
            <form onSubmit={handleSubmit} className={FORM_CARD_CLASS}>
              <div className={FIELDS_GRID_CLASS}>
                {config.fields.map((field) => (
                  <FormField
                    key={field.name}
                    field={field}
                    value={form[field.name] ?? (field.type === 'checkbox' ? false : '')}
                    onChange={(value) => updateField(field.name, value)}
                    accent="sky"
                  />
                ))}
              </div>

              <OpportunityFormFieldsEditor fields={applicationForm} onChange={setApplicationForm} />

              <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-5">
                <Link
                  href={`/lab-head/opportunities/${params.id}/applications`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-600 hover:text-sky-700"
                >
                  <Users size={15} /> View applications
                </Link>
                <div className="flex gap-3">
                  <Link href="/lab-head/opportunities" className={GHOST_BUTTON_CLASS}>
                    Cancel
                  </Link>
                  <button type="submit" disabled={submitting} className={primaryButtonClass('sky')}>
                    {submitting ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
