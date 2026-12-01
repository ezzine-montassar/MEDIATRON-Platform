'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, TriangleAlert, X as XIcon } from 'lucide-react';
import { fetchPendingGroups, type PendingGroup } from '@/lib/pendingApprovals';
import { ApiError } from '@/lib/api';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';

const STATUS_STYLES: Record<string, string> = {
  pending_add: 'bg-amber-100 text-amber-800',
  pending_update: 'bg-blue-100 text-blue-800',
  pending_delete: 'bg-red-100 text-red-800',
};
const STATUS_LABELS: Record<string, string> = {
  pending_add: 'New',
  pending_update: 'Edit',
  pending_delete: 'Removal',
};

export function PendingApprovalsSection() {
  const [groups, setGroups] = useState<PendingGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    try {
      setGroups(await fetchPendingGroups());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  // An Admin can withdraw a submission (hard-deleted server-side) while this
  // page sits open on the Lab Head's screen — re-pull when the tab refocuses
  // so withdrawn items don't linger as ghost rows.
  useRefreshOnFocus(refresh);

  async function act(group: PendingGroup, action: 'approve' | 'reject', id: string) {
    try {
      await (action === 'approve' ? group.approve(id) : group.reject(id));
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  const total = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Pending Approvals</h1>
        <p className="mt-1 text-sm text-gray-500">
          {loading
            ? 'Loading...'
            : total === 0
              ? "You're all caught up."
              : `${total} item${total === 1 ? '' : 's'} awaiting your review, across ${groups.length} resource${groups.length === 1 ? '' : 's'}.`}
        </p>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <div key={group.key}>
              <div className="mb-3 flex items-center justify-between gap-4">
                <h2 className="flex items-center gap-2 text-base font-semibold text-gray-900">
                  <group.icon size={18} className="text-gray-400" />
                  {group.label}
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                    {group.items.length}
                  </span>
                </h2>
                <Link href={group.href} className="shrink-0 text-xs font-medium text-cyan-600 hover:text-cyan-700">
                  View all {group.label.toLowerCase()}
                </Link>
              </div>

              {group.items.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-gray-200 px-4 py-6 text-center">
                  <p className="mx-auto text-sm text-gray-400">
                    No {group.label.toLowerCase()} pending approval.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {group.items.map((item) => (
                    <div key={item.id} className="flex flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-900">{item.title || 'Untitled'}</p>
                          {item.subtitle && <p className="truncate text-sm text-gray-500">{item.subtitle}</p>}
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                            STATUS_STYLES[item.status] ?? 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {STATUS_LABELS[item.status] ?? item.status}
                        </span>
                      </div>
                      {item.note && (
                        <p className="mb-2 flex items-center gap-1.5 text-xs text-amber-600">
                          <TriangleAlert size={12} className="shrink-0" /> {item.note}
                        </p>
                      )}
                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 hover:text-cyan-700"
                        >
                          <ExternalLink size={12} /> Verify source
                        </a>
                      )}
                      <div className="mt-auto flex items-center gap-4 border-t border-gray-100 pt-3">
                        <button
                          onClick={() => act(group, 'approve', item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 hover:text-emerald-700"
                        >
                          <Check size={13} /> Approve
                        </button>
                        <button
                          onClick={() => act(group, 'reject', item.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-600"
                        >
                          <XIcon size={13} /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
