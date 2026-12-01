'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Briefcase } from 'lucide-react';
import { getAdminResourceConfig, type AdminResourceConfig } from '@/lib/adminResourceConfigs';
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

const DEFAULT_APPLICATION_FORM: OpportunityFormField[] = [
  { id: 'applicant_name', label: 'Full name', type: 'text', required: true, options: [], fixed: true },
  { id: 'applicant_email', label: 'Email', type: 'email', required: true, options: [], fixed: true },
];

export default function NewOpportunityPage() {
  const router = useRouter();
  const config = getAdminResourceConfig('opportunities') as AdminResourceConfig;
  const [form, setForm] = useState<Record<string, string | boolean>>({ open_status: 'open' });
  const [applicationForm, setApplicationForm] = useState<OpportunityFormField[]>(DEFAULT_APPLICATION_FORM);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function updateField(name: string, value: string | boolean) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { ...form, application_form: applicationForm };
      if (payload.deadline === '') delete payload.deadline;
      await adminOpportunitiesApi.create(payload);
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
        title="New opportunity"
        subtitle="Define the listing and, optionally, an application form for candidates to fill out."
        backHref="/lab-head/opportunities"
        backLabel="Back to opportunities"
      />

      {error && <ErrorBanner message={error} />}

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

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
          <Link href="/lab-head/opportunities" className={GHOST_BUTTON_CLASS}>
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className={primaryButtonClass('sky')}>
            {submitting ? 'Saving...' : 'Create opportunity'}
          </button>
        </div>
      </form>
    </div>
  );
}
