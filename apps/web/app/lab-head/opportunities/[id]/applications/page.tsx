'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Circle, FileText, Trash2, Users } from 'lucide-react';
import {
  adminOpportunitiesApi,
  type OpportunityApiOut,
  type OpportunityApplicationApiOut,
  type OpportunityApplicationFileAnswer,
} from '@/lib/adminApi';
import { ApiError } from '@/lib/api';
import { ACCENT_THEMES } from '@/lib/adminTheme';
import { cn } from '@/lib/utils';
import { SectionHeader } from '@/components/admin/ui/SectionHeader';

function isFileAnswer(value: unknown): value is OpportunityApplicationFileAnswer {
  return typeof value === 'object' && value !== null && 'media_id' in value;
}

function formatAnswer(value: OpportunityApplicationApiOut['answers'][string]): string {
  if (value == null || value === '') return '—';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : '—';
  if (isFileAnswer(value)) return value.filename;
  return String(value);
}

export default function OpportunityApplicationsPage({ params }: { params: { id: string } }) {
  const [opportunity, setOpportunity] = useState<OpportunityApiOut | null>(null);
  const [applications, setApplications] = useState<OpportunityApplicationApiOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'new' | 'reviewed'>('all');

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [opportunityData, applicationsData] = await Promise.all([
        adminOpportunitiesApi.get(params.id),
        adminOpportunitiesApi.listApplications(params.id),
      ]);
      setOpportunity(opportunityData);
      setApplications(applicationsData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const fieldLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const field of opportunity?.application_form ?? []) map[field.id] = field.label;
    return map;
  }, [opportunity]);

  const filtered = applications.filter((a) => {
    if (filter === 'new') return !a.reviewed;
    if (filter === 'reviewed') return a.reviewed;
    return true;
  });

  async function toggleReviewed(application: OpportunityApplicationApiOut) {
    try {
      const updated = await adminOpportunitiesApi.setApplicationReviewed(application.id, !application.reviewed);
      setApplications((prev) => prev.map((a) => (a.id === application.id ? updated : a)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  async function removeApplication(id: string) {
    if (!window.confirm('Delete this application permanently?')) return;
    try {
      await adminOpportunitiesApi.removeApplication(id);
      setApplications((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  return (
    <div>
      <Link
        href={`/lab-head/opportunities/${params.id}/edit`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 transition hover:text-gray-800"
      >
        <ArrowLeft size={16} /> Back to opportunity
      </Link>

      <SectionHeader
        accent="sky"
        icon={Users}
        title={opportunity ? `Applications — ${opportunity.title}` : 'Applications'}
        subtitle={`${applications.length} submission${applications.length === 1 ? '' : 's'} · ${applications.filter((a) => !a.reviewed).length} new`}
      />

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6 inline-flex rounded-xl border border-gray-200 bg-white p-1 shadow-sm">
        {(['all', 'new', 'reviewed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize transition',
              filter === f ? 'bg-sky-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-800',
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 py-16 text-center">
          <Users size={28} className="text-gray-300" />
          <p className="text-sm text-gray-500">No applications {filter !== 'all' ? `(${filter})` : ''} yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((application) => (
            <div
              key={application.id}
              className={cn(
                'rounded-2xl border bg-white p-5 shadow-sm',
                application.reviewed ? 'border-gray-200' : 'border-sky-300',
              )}
            >
              <div className="mb-4 flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
                <div>
                  <p className="font-medium text-gray-900">
                    {formatAnswer(application.answers.applicant_name)}
                  </p>
                  <p className="text-sm text-gray-500">{formatAnswer(application.answers.applicant_email)}</p>
                  <p className="mt-1 text-xs text-gray-400">
                    Submitted {new Date(application.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    onClick={() => toggleReviewed(application)}
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs font-medium transition',
                      application.reviewed ? 'text-emerald-600 hover:text-emerald-700' : ACCENT_THEMES.sky.linkHover + ' text-gray-500',
                    )}
                  >
                    {application.reviewed ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                    {application.reviewed ? 'Reviewed' : 'Mark reviewed'}
                  </button>
                  <button
                    onClick={() => removeApplication(application.id)}
                    className="text-gray-400 transition hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Object.entries(application.answers)
                  .filter(([fieldId]) => fieldId !== 'applicant_name' && fieldId !== 'applicant_email')
                  .map(([fieldId, value]) => (
                    <div key={fieldId}>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                        {fieldLabels[fieldId] ?? fieldId}
                      </dt>
                      <dd className="mt-0.5 text-sm text-gray-700">
                        {isFileAnswer(value) && value.url ? (
                          <a
                            href={value.url}
                            className="inline-flex items-center gap-1.5 text-sky-600 hover:underline"
                          >
                            <FileText size={14} /> {value.filename}
                          </a>
                        ) : (
                          formatAnswer(value)
                        )}
                      </dd>
                    </div>
                  ))}
              </dl>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
