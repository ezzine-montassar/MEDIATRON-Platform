'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Trash2,
  Check,
  X as XIcon,
  Pencil,
  BookOpen,
  Users,
  ExternalLink,
  TriangleAlert,
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
} from 'lucide-react';
import { publicationsApi, ApiError, type PublicationApiOut, type PublicationCountApiOut } from '@/lib/api';
import { sourceLabel } from '@/lib/adapters';
import { ACCENT_THEMES } from '@/lib/adminTheme';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterBarSelect } from '@/lib/filters/types';
import {
  buildPublicationFacets,
  buildPublicationSelects,
  emptyPublicationFilterState,
  isPublicationFilterDirty,
  matchesPublicationFilters,
  sortPublicationsBy,
  toPublicationFilterRow,
  type PublicationFilterState,
} from '@/lib/filters/publications';
import { SectionHeader } from './ui/SectionHeader';
import { primaryButtonClass } from './ui/FormChrome';

const ACCENT = 'cyan' as const;
const theme = ACCENT_THEMES[ACCENT];
const PAGE_SIZE = 25;
// The list still loads every row so search/filter can run client-side; the
// header count comes from /publications/count so it stays exact no matter
// how large the table gets (the fetch cap only bounds what's rendered).
const LIST_FETCH_LIMIT = 10000;

const TYPE_LABELS: Record<string, string> = {
  journal: 'Journal',
  conference: 'Conference',
  book_chapter: 'Book Chapter',
  preprint: 'Preprint',
};

const STATUS_STYLES: Record<string, string> = {
  confirmed: 'bg-green-100 text-green-800',
  pending_add: 'bg-amber-100 text-amber-800',
  pending_update: 'bg-blue-100 text-blue-800',
  pending_delete: 'bg-red-100 text-red-800',
};
const STATUS_LABELS: Record<string, string> = {
  confirmed: 'Confirmed',
  pending_add: 'Pending add',
  pending_update: 'Pending edit',
  pending_delete: 'Pending delete',
};
const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));

function yearNumberOf(item: PublicationApiOut): number | null {
  return item.publication_date ? new Date(item.publication_date).getFullYear() : null;
}

function yearOf(item: PublicationApiOut): string {
  const y = yearNumberOf(item);
  return y == null ? '' : String(y);
}

// Only ever mounted under /lab-head — Table 10 gives Admin no add/edit/
// delete rights on publications, so there's no /admin/publications route.
export function PublicationsAdminSection() {
  const base = '/lab-head';
  const [items, setItems] = useState<PublicationApiOut[]>([]);
  const [count, setCount] = useState<PublicationCountApiOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const baseline = useMemo<PublicationFilterState>(() => emptyPublicationFilterState(), []);
  const [state, setState] = useState<PublicationFilterState>(baseline);
  const patch = (next: Partial<PublicationFilterState>) => setState((prev) => ({ ...prev, ...next }));
  // Admin-only: the approval-workflow status, kept beside the shared filters.
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const filterRows = useMemo(() => items.map(toPublicationFilterRow), [items]);
  const facets = useMemo(() => buildPublicationFacets(filterRows), [filterRows]);

  const selects: FilterBarSelect[] = [
    ...buildPublicationSelects(state, patch, facets),
    {
      id: 'reviewStatus',
      label: 'Review status',
      value: statusFilter,
      onChange: setStatusFilter,
      allLabel: 'All statuses',
      options: STATUS_OPTIONS,
      group: 'admin',
    },
  ];

  const filteredItems = useMemo(() => {
    const matched = items.filter(
      (item) =>
        matchesPublicationFilters(toPublicationFilterRow(item), state) &&
        (statusFilter === 'all' || item.status === statusFilter),
    );
    return sortPublicationsBy(matched, yearNumberOf, state);
  }, [items, state, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedItems = useMemo(
    () => filteredItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [filteredItems, currentPage],
  );

  // Any change to the filters should bring the user back to the first page.
  useEffect(() => {
    setPage(1);
  }, [state, statusFilter]);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [confirmed, pending, totals] = await Promise.all([
        publicationsApi.list({ limit: LIST_FETCH_LIMIT }),
        publicationsApi.listPending(),
        publicationsApi.count(),
      ]);
      setItems([...pending, ...confirmed]);
      setCount(totals);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function act(action: 'remove' | 'approve' | 'reject', id: string) {
    try {
      await publicationsApi[action](id);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  return (
    <div>
      <SectionHeader
        accent={ACCENT}
        icon={BookOpen}
        title="Publications"
        subtitle={
          count
            ? `${count.total.toLocaleString()} publication${count.total === 1 ? '' : 's'}${count.pending > 0 ? ` · ${count.pending.toLocaleString()} pending review` : ''}`
            : `${items.length} publications`
        }
        actions={
          <Link href={`${base}/publications/new`} className={primaryButtonClass(ACCENT)}>
            <Plus size={16} /> Add publication
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6">
        <FilterBar
          variant="admin"
          accent={ACCENT}
          search={state.search}
          onSearchChange={(v) => patch({ search: v })}
          searchPlaceholder="Search by title, author, journal/conference, or DOI..."
          selects={selects}
          isDirty={isPublicationFilterDirty(state, baseline) || statusFilter !== 'all'}
          onReset={() => {
            setState(baseline);
            setStatusFilter('all');
          }}
          actions={
            <button
              type="button"
              onClick={() => patch({ sort: state.sort === 'desc' ? 'asc' : 'desc' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50"
            >
              {state.sort === 'desc' ? <ArrowDownWideNarrow size={16} /> : <ArrowUpWideNarrow size={16} />}
              Year {state.sort === 'desc' ? '(newest)' : '(oldest)'}
            </button>
          }
        />
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 py-16 text-center">
          <BookOpen size={28} className="text-gray-300" />
          <p className="text-sm text-gray-500">
            {items.length === 0 ? 'No publications yet.' : 'No publications match your search/filters.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pagedItems.map((item) => {
            const source = item.journal_name || item.conference_name || item.publisher;
            const year = yearOf(item);
            const hasNameMatch = item.authors.some((a) => a.match_confidence === 'name');
            return (
              <div
                key={item.id}
                className={`flex gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md ${theme.cardHover}`}
              >
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${theme.iconBg}`}>
                  <BookOpen size={20} className={theme.iconText} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="font-medium text-gray-900">{item.title}</p>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                        {TYPE_LABELS[item.type] ?? item.type}
                      </span>
                      {year && <span className="text-sm text-gray-400">{year}</span>}
                    </div>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500">
                    <Users size={13} className="shrink-0 text-gray-400" />
                    {item.authors.map((a) => a.name).join(', ') || 'No authors'}
                    {source && <span className="italic text-gray-400">· {source}</span>}
                  </p>
                  {hasNameMatch && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-600">
                      <TriangleAlert size={12} className="shrink-0" />
                      Matched by name (no ORCID on file) — verify before approving
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-gray-100 pt-3">
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                    {item.sources.map((s) => (
                      <a
                        key={s.source_url}
                        href={s.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition ${theme.linkHover}`}
                      >
                        <ExternalLink size={13} /> Verify on {sourceLabel(s.source_name)}
                      </a>
                    ))}
                    {item.status === 'confirmed' ? (
                      <>
                        <Link
                          href={`${base}/publications/${item.id}/edit`}
                          className={`inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition ${theme.linkHover}`}
                        >
                          <Pencil size={13} /> Edit
                        </Link>
                        <button
                          onClick={() => act('remove', item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-red-600"
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => act('approve', item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 transition hover:text-emerald-700"
                        >
                          <Check size={13} /> Approve
                        </button>
                        <button
                          onClick={() => act('reject', item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-red-500 transition hover:text-red-600"
                        >
                          <XIcon size={13} /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {pageCount > 1 && (
            <div className="flex items-center justify-between gap-3 pt-2 text-sm text-gray-500">
              <span>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredItems.length)} of{' '}
                {filteredItems.length.toLocaleString()}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="px-2 tabular-nums">
                  {currentPage} / {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                  disabled={currentPage === pageCount}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
