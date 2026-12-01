'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2, Check, X as XIcon, Pencil } from 'lucide-react';
import { getAdminResourceConfig, type AdminResourceConfig } from '@/lib/adminResourceConfigs';
import { ApiError, researchAxesApi, membersApi } from '@/lib/api';
import { ACCENT_THEMES } from '@/lib/adminTheme';
import type { ApprovalStatus } from '@/lib/adminApi';
import { FilterBar } from '@/components/ui/FilterBar';
import { PagedListing } from '@/components/ui/PagedListing';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import type { FilterBarSelect, FilterOption } from '@/lib/filters/types';
import { filtersDirty } from '@/lib/filters/types';
import { SectionHeader } from './ui/SectionHeader';
import { primaryButtonClass } from './ui/FormChrome';

interface Item {
  id: string;
  status: ApprovalStatus;
  [key: string]: unknown;
}

function StatusBadge({ status }: { status: ApprovalStatus }) {
  const styles: Record<ApprovalStatus, string> = {
    confirmed: 'bg-green-100 text-green-800',
    pending_add: 'bg-amber-100 text-amber-800',
    pending_update: 'bg-blue-100 text-blue-800',
    pending_delete: 'bg-red-100 text-red-800',
  };
  const labels: Record<ApprovalStatus, string> = {
    confirmed: 'Confirmed',
    pending_add: 'Pending add',
    pending_update: 'Pending edit',
    pending_delete: 'Pending delete',
  };
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}

export function AdminResourceSection({
  resourceKey,
  role,
}: {
  resourceKey: string;
  role: 'admin' | 'lab_head';
}) {
  const config = getAdminResourceConfig(resourceKey) as AdminResourceConfig;
  const theme = ACCENT_THEMES[config.accent];
  const base = role === 'admin' ? '/admin' : '/lab-head';
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const spec = config.resourceFilters;
  const baseline = useMemo<Record<string, string>>(
    () => spec?.emptyState() ?? { search: '' },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config.key],
  );
  const [state, setState] = useState<Record<string, string>>(baseline);
  const setField = (id: string, value: string) => setState((prev) => ({ ...prev, [id]: value }));

  const [axisOptions, setAxisOptions] = useState<FilterOption[]>([]);
  const [memberOptions, setMemberOptions] = useState<FilterOption[]>([]);

  // Reset filter state whenever the section switches resource.
  useEffect(() => {
    setState(baseline);
  }, [baseline]);

  useEffect(() => {
    if (spec?.needsAxes) {
      researchAxesApi
        .list()
        .then((axes) => setAxisOptions(axes.map((a) => ({ value: a.id, label: a.short_title ?? a.title }))))
        .catch(() => setAxisOptions([]));
    }
    if (spec?.needsMembers) {
      membersApi
        .list()
        .then((members) =>
          setMemberOptions(members.map((m) => ({ value: m.id, label: `${m.first_name} ${m.last_name}`.trim() }))),
        )
        .catch(() => setMemberOptions([]));
    }
  }, [spec?.needsAxes, spec?.needsMembers]);

  const selects: FilterBarSelect[] = spec
    ? spec.buildSelects({ state, setField, items, axes: axisOptions, members: memberOptions })
    : [];

  const filteredItems = useMemo(() => {
    if (spec) return items.filter((item) => spec.matches(item, state));
    const q = (state.search ?? '').trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const haystack = [
        config.titleField === '__fullname' ? `${item.first_name} ${item.last_name}` : item[config.titleField],
        ...config.subtitleFields.map((f) => item[f]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, state, spec, config]);

  async function refresh({ background = false }: { background?: boolean } = {}) {
    if (!background) setLoading(true);
    setError(null);
    try {
      const [confirmed, pending] = await Promise.all([config.api.list(), config.api.listPending()]);
      // A `pending_delete` row is returned by BOTH calls (still public, and
      // awaiting the lab head) — show it once, keeping its pending status.
      const pendingIds = new Set((pending as Item[]).map((p) => p.id));
      setItems([...(pending as Item[]), ...(confirmed as Item[]).filter((c) => !pendingIds.has(c.id))]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.key]);

  // Keep the list honest when another role changes it from elsewhere while
  // this tab is open — e.g. an Admin withdrawing a submission they made
  // (hard-deleted server-side) that would otherwise stay as a ghost row here.
  // Background refresh: refetch silently, without flashing the loading state.
  useRefreshOnFocus(() => refresh({ background: true }));

  async function act(action: 'remove' | 'approve' | 'reject', id: string) {
    try {
      await config.api[action](id);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  const Icon = config.icon;

  return (
    <div>
      <SectionHeader
        accent={config.accent}
        icon={Icon}
        title={config.label}
        subtitle={`${items.length} ${items.length === 1 ? config.singular : config.label.toLowerCase()}`}
        actions={
          <Link href={`${base}/${resourceKey}/new`} className={primaryButtonClass(config.accent)}>
            <Plus size={16} />
            Add {config.singular}
          </Link>
        }
      />

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6">
        <FilterBar
          variant="admin"
          accent={config.accent}
          search={state.search ?? ''}
          onSearchChange={(v) => setField('search', v)}
          searchPlaceholder={spec?.searchPlaceholder ?? `Search ${config.label.toLowerCase()}...`}
          selects={selects}
          isDirty={filtersDirty(state, baseline)}
          onReset={() => setState(baseline)}
        />
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-gray-300 py-16 text-center">
          <Icon size={28} className="text-gray-300" />
          <p className="text-sm text-gray-500">
            {items.length === 0 ? `No ${config.label.toLowerCase()} yet.` : `No ${config.label.toLowerCase()} match your search/filters.`}
          </p>
        </div>
      ) : (
        <PagedListing
          items={filteredItems}
          itemNoun={config.label.toLowerCase()}
          ariaLabel={`${config.label} pages`}
          listClassName="grid grid-cols-1 gap-4 lg:grid-cols-2"
          edgeArrows={false}
          getKey={(item) => item.id}
          renderItem={(item) => (
            <div
              className={`flex flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md ${theme.cardHover}`}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  {config.imageUrlField && item[config.imageUrlField] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={String(item[config.imageUrlField])}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-lg border border-gray-100 object-cover"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">
                      {config.titleField === '__fullname'
                        ? `${item.first_name} ${item.last_name}`
                        : String(item[config.titleField] ?? '')}
                    </p>
                    {config.subtitleFields.map((f) =>
                      item[f] ? (
                        <p key={f} className="truncate text-sm text-gray-500">
                          {String(item[f])}
                        </p>
                      ) : null,
                    )}
                  </div>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="mt-auto flex items-center gap-4 border-t border-gray-100 pt-3">
                {item.status === 'confirmed' ? (
                  <>
                    <Link
                      href={`${base}/${resourceKey}/${item.id}/edit`}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition ${theme.linkHover}`}
                    >
                      <Pencil size={13} /> Edit
                    </Link>
                    <button
                      onClick={() => act('remove', item.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-red-600"
                    >
                      <Trash2 size={13} /> {role === 'admin' ? 'Request removal' : 'Delete'}
                    </button>
                  </>
                ) : role === 'lab_head' ? (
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
                ) : (
                  <>
                    <span className="text-xs text-gray-400">Awaiting lab head review</span>
                    {item.status === 'pending_add' && (
                      // Not yet approved by the lab head — the admin can still
                      // pull their own submission before it's published.
                      <button
                        onClick={() => act('remove', item.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-red-600"
                      >
                        <Trash2 size={13} /> Withdraw
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        />
      )}
    </div>
  );
}
