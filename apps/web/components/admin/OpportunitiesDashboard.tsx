'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Pencil,
  Trash2,
  GraduationCap,
  FlaskConical,
  Backpack,
  Briefcase,
  Clock,
  AlertTriangle,
  Lock,
  Unlock,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { adminOpportunitiesApi, type OpportunityApiOut } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';
import { ACCENT_THEMES } from '@/lib/adminTheme';
import { cn } from '@/lib/utils';
import { FilterBar } from '@/components/ui/FilterBar';
import {
  buildOpportunitySelects,
  emptyOpportunityFilterState,
  isOpportunityFilterDirty,
  matchesOpportunityFilters,
  type OpportunityFilterState,
} from '@/lib/filters/opportunities';
import { SectionHeader } from './ui/SectionHeader';
import { primaryButtonClass } from './ui/FormChrome';

const ACCENT = 'sky' as const;

const TYPE_META: Record<OpportunityApiOut['opportunity_type'], { label: string; icon: LucideIcon; chip: string }> = {
  phd: { label: 'PhD', icon: GraduationCap, chip: 'bg-violet-100 text-violet-700' },
  postdoc: { label: 'Postdoc', icon: FlaskConical, chip: 'bg-cyan-100 text-cyan-700' },
  internship: { label: 'Internship', icon: Backpack, chip: 'bg-amber-100 text-amber-700' },
  job: { label: 'Job', icon: Briefcase, chip: 'bg-emerald-100 text-emerald-700' },
};

function daysUntil(deadline: string | null): number | null {
  if (!deadline) return null;
  const ms = new Date(deadline).getTime() - Date.now();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function DeadlineChip({ deadline }: { deadline: string | null }) {
  if (!deadline) return <span className="text-xs text-gray-400">No deadline</span>;
  const days = daysUntil(deadline);
  const formatted = new Date(deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  if (days === null) return null;
  if (days < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-400">
        <Clock size={12} /> Closed {formatted}
      </span>
    );
  }
  if (days <= 14) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
        <AlertTriangle size={12} /> {days === 0 ? 'Today' : `${days}d left`} · {formatted}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500">
      <Clock size={12} /> {formatted}
    </span>
  );
}

function StatTile({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className={cn('text-2xl font-bold', accent)}>{value}</p>
      <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
    </div>
  );
}

export function OpportunitiesDashboard() {
  const [items, setItems] = useState<OpportunityApiOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const baseline = useMemo<OpportunityFilterState>(() => emptyOpportunityFilterState(), []);
  const [state, setState] = useState<OpportunityFilterState>(baseline);
  const patch = (next: Partial<OpportunityFilterState>) => setState((prev) => ({ ...prev, ...next }));
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setItems(await adminOpportunitiesApi.list());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const stats = useMemo(
    () => ({
      total: items.length,
      open: items.filter((p) => p.open_status === 'open').length,
      closed: items.filter((p) => p.open_status === 'closed').length,
      closingSoon: items.filter((p) => p.open_status === 'open' && (daysUntil(p.deadline) ?? 999) <= 14).length,
    }),
    [items],
  );

  const filtered = useMemo(
    () =>
      items
        .filter((p) =>
          matchesOpportunityFilters(
            { title: p.title, description: p.description, type: p.opportunity_type, status: p.open_status },
            state,
          ),
        )
        .sort((a, b) => {
          if (a.open_status !== b.open_status) return a.open_status === 'open' ? -1 : 1;
          return (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
        }),
    [items, state],
  );

  async function toggleStatus(item: OpportunityApiOut) {
    setBusyId(item.id);
    try {
      await adminOpportunitiesApi.update(item.id, { open_status: item.open_status === 'open' ? 'closed' : 'open' });
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this opportunity permanently?')) return;
    try {
      await adminOpportunitiesApi.remove(id);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  return (
    <div>
      <SectionHeader
        accent={ACCENT}
        icon={Briefcase}
        title="Opportunities"
        subtitle="PhD, postdoc, internship, and job openings shown on the public site."
        actions={
          <Link href="/lab-head/opportunities/new" className={primaryButtonClass(ACCENT)}>
            <Plus size={16} />
            New opportunity
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Total" value={stats.total} accent="text-gray-900" />
        <StatTile label="Open" value={stats.open} accent="text-emerald-600" />
        <StatTile label="Closed" value={stats.closed} accent="text-gray-400" />
        <StatTile label="Closing soon" value={stats.closingSoon} accent="text-red-600" />
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6">
        <FilterBar
          variant="admin"
          accent={ACCENT}
          search={state.search}
          onSearchChange={(v) => patch({ search: v })}
          searchPlaceholder="Search by title..."
          selects={buildOpportunitySelects(state, patch)}
          isDirty={isOpportunityFilterDirty(state, baseline)}
          onReset={() => setState(baseline)}
        />
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 py-16 text-center">
          <Briefcase size={28} className="text-gray-300" />
          <p className="text-sm text-gray-500">
            {items.length === 0 ? 'No opportunities yet.' : 'No opportunities match your search/filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const meta = TYPE_META[item.opportunity_type];
            const TypeIcon = meta.icon;
            const isOpen = item.open_status === 'open';
            return (
              <div
                key={item.id}
                className={cn(
                  'flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md',
                  isOpen ? 'border-gray-200 hover:border-sky-300' : 'border-gray-100 bg-gray-50/60',
                )}
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', meta.chip)}>
                    <TypeIcon size={13} /> {meta.label}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold',
                      isOpen ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600',
                    )}
                  >
                    {isOpen ? 'Open' : 'Closed'}
                  </span>
                </div>

                <h3 className={cn('font-display text-base font-semibold leading-snug', isOpen ? 'text-gray-900' : 'text-gray-500')}>
                  {item.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-sm text-gray-500">{item.description}</p>

                <div className="mt-3">
                  <DeadlineChip deadline={item.deadline} />
                </div>

                <div className="mt-4 flex items-center gap-4 border-t border-gray-100 pt-3">
                  <button
                    onClick={() => toggleStatus(item)}
                    disabled={busyId === item.id}
                    title={isOpen ? 'Close this opportunity' : 'Reopen this opportunity'}
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs font-medium transition disabled:opacity-50',
                      isOpen ? 'text-gray-500 hover:text-amber-600' : 'text-gray-500 hover:text-emerald-600',
                    )}
                  >
                    {isOpen ? <Lock size={13} /> : <Unlock size={13} />}
                    {isOpen ? 'Close' : 'Reopen'}
                  </button>
                  <Link
                    href={`/lab-head/opportunities/${item.id}/edit`}
                    className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition', ACCENT_THEMES[ACCENT].linkHover)}
                  >
                    <Pencil size={13} /> Edit
                  </Link>
                  <Link
                    href={`/lab-head/opportunities/${item.id}/applications`}
                    className={cn('inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition', ACCENT_THEMES[ACCENT].linkHover)}
                  >
                    <Users size={13} /> Applications
                  </Link>
                  <button
                    onClick={() => remove(item.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-red-600"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
