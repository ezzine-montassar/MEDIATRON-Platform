'use client';

import { Fragment, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Plus, Trash2, Pencil, KeyRound, Lock, Unlock, UserCog } from 'lucide-react';
import { getAdminResourceConfig, type AdminResourceConfig } from '@/lib/adminResourceConfigs';
import { ApiError, researchAxesApi } from '@/lib/api';
import { memberAccountsApi, type AccountStatus } from '@/lib/adminApi';
import { categoryLabels } from '@/components/members/MemberCard';
import { photoFrameStyle } from '@/components/members/InitialsAvatar';
import { cn } from '@/lib/utils';
import { FilterBar } from '@/components/ui/FilterBar';
import type { FilterOption } from '@/lib/filters/types';
import {
  buildMemberSelects,
  emptyMemberFilterState,
  groupMembersByRole,
  isMemberFilterDirty,
  matchesMemberFilters,
  type MemberFilterRow,
  type MemberFilterState,
} from '@/lib/filters/members';
import { SectionHeader } from './ui/SectionHeader';
import { primaryButtonClass, inputClass } from './ui/FormChrome';

const ACCENT = 'indigo' as const;

type MemberStatus = 'active' | 'alumni' | 'in_memoriam';

interface Item {
  id: string;
  member_status: MemberStatus;
  [key: string]: unknown;
}

const STATUS_LABELS: Record<MemberStatus, string> = {
  active: 'Active',
  alumni: 'Alumni',
  in_memoriam: 'In Memoriam',
};

const AVATAR_COLORS = ['bg-cyan-500', 'bg-indigo-500', 'bg-violet-500', 'bg-amber-500', 'bg-emerald-500', 'bg-rose-500'];

function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function StatusBadge({ status }: { status: MemberStatus }) {
  const styles: Record<MemberStatus, string> = {
    active: 'bg-green-100 text-green-800',
    alumni: 'bg-gray-100 text-gray-600',
    in_memoriam: 'bg-slate-200 text-slate-700',
  };
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}>{STATUS_LABELS[status]}</span>;
}

const ROLE_LABELS: Record<string, string> = {
  member: 'Member',
  admin: 'Admin',
  lab_head: 'Lab Head',
};

function AccountBadge({ role }: { role: string }) {
  const styles: Record<string, string> = {
    member: 'bg-gray-100 text-gray-700',
    admin: 'bg-cyan-100 text-cyan-800',
    lab_head: 'bg-purple-100 text-purple-800',
  };
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${styles[role] ?? styles.member}`}>
      {ROLE_LABELS[role] ?? role}
    </span>
  );
}

function memberName(item: Item): string {
  return `${item.last_name ?? ''} ${item.first_name ?? ''}`.toString().toLowerCase().trim();
}

function sortByName(items: Item[]): Item[] {
  return [...items].sort((a, b) => memberName(a).localeCompare(memberName(b)));
}

function memberFilterRow(item: Item): MemberFilterRow {
  return {
    name: `${item.first_name ?? ''} ${item.last_name ?? ''}`.trim(),
    title: (item.title as string) || (item.grade as string) || '',
    category: (item.category as string) ?? null,
    status: item.member_status,
    axisIds: (item.axis_ids as string[] | undefined) ?? [],
    email: (item.email as string) || undefined,
    institution: (item.institution as string) ?? null,
  };
}

function MemberRow({
  item,
  base,
  account,
  onRemove,
  onCreateAccount,
  onChangeStatus,
  onToggleAccountActive,
}: {
  item: Item;
  base: string;
  account: AccountStatus | undefined;
  onRemove: (id: string) => void;
  onCreateAccount: (item: Item) => void;
  onChangeStatus: (item: Item) => void;
  onToggleAccountActive: (item: Item, account: AccountStatus) => void;
}) {
  const fullName = `${item.first_name} ${item.last_name}`;
  const initials = `${String(item.first_name ?? '?')[0]}${String(item.last_name ?? '?')[0]}`.toUpperCase();
  const roleLabel = (item.category ? categoryLabels[item.category as keyof typeof categoryLabels] : null) ?? (item.grade as string) ?? '—';
  const photoUrl = item.photo_url as string | null | undefined;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const dimmed = item.member_status !== 'active';

  return (
    <tr className={cn('border-b border-gray-100 last:border-0 hover:bg-indigo-50/40', dimmed && 'bg-gray-50/80 hover:bg-gray-100/80')}>
      <td className="whitespace-nowrap px-4 py-3">
        <div className="flex items-center gap-3">
          {photoUrl ? (
            <div className={cn('h-9 w-9 shrink-0 overflow-hidden rounded-lg', dimmed && 'opacity-50 grayscale')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl}
                alt=""
                className="h-full w-full object-cover"
                style={photoFrameStyle(num(item.photo_position_x, 50), num(item.photo_position_y, 50), num(item.photo_zoom, 1))}
              />
            </div>
          ) : (
            <div
              className={cn(
                `flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-medium text-white ${avatarColor(fullName)}`,
                dimmed && 'opacity-50 grayscale',
              )}
            >
              {initials}
            </div>
          )}
          <span className={cn('font-medium', dimmed ? 'text-gray-400' : 'text-gray-900')}>{fullName}</span>
        </div>
      </td>
      <td className={cn('whitespace-nowrap px-4 py-3', dimmed ? 'text-gray-400' : 'text-gray-600')}>{String(item.email ?? '—')}</td>
      <td className="whitespace-nowrap px-4 py-3">
        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">{roleLabel}</span>
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <div className="flex flex-col items-start gap-1.5">
          <StatusBadge status={item.member_status} />
          {account?.has_account && <AccountBadge role={account.role ?? 'member'} />}
          {account && !account.has_account && (
            <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-500">No account</span>
          )}
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href={`${base}/members/${item.id}/edit`} title="Edit" className="text-gray-400 transition hover:text-indigo-600">
            <Pencil size={16} />
          </Link>
          <button title="Delete" onClick={() => onRemove(item.id)} className="text-gray-400 transition hover:text-red-600">
            <Trash2 size={16} />
          </button>
          <button title="Change status" onClick={() => onChangeStatus(item)} className="text-gray-400 transition hover:text-indigo-600">
            <UserCog size={16} />
          </button>
          {!account?.has_account && (
            <button title="Create account" onClick={() => onCreateAccount(item)} className="text-gray-400 transition hover:text-indigo-600">
              <KeyRound size={16} />
            </button>
          )}
          {account?.has_account && (
            <button
              title={account.is_active === false ? 'Activate account' : 'Deactivate account'}
              onClick={() => onToggleAccountActive(item, account)}
              className={cn('transition', account.is_active === false ? 'text-gray-400 hover:text-emerald-600' : 'text-gray-400 hover:text-amber-600')}
            >
              {account.is_active === false ? <Unlock size={16} /> : <Lock size={16} />}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

/** Table 6/8: the Lab Head changes a member's status (active/alumni/in
 * memoriam) and, for in_memoriam, records a death date shown on the public
 * directory card in place of title/email. */
function StatusModal({
  item,
  onClose,
  onSave,
}: {
  item: Item;
  onClose: () => void;
  onSave: (status: MemberStatus, deathDate: string | null) => void;
}) {
  const [status, setStatus] = useState<MemberStatus>(item.member_status);
  const [deathDate, setDeathDate] = useState((item.death_date as string | null) ?? '');
  const cls = inputClass(ACCENT);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-1 text-lg font-semibold text-gray-900">Change status</h2>
        <p className="mb-4 text-sm text-gray-500">
          For {item.first_name as string} {item.last_name as string}.
        </p>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as MemberStatus)} className={cls}>
              {(Object.keys(STATUS_LABELS) as MemberStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          {status === 'in_memoriam' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">Death date</label>
              <input type="date" className={cls} value={deathDate} onChange={(e) => setDeathDate(e.target.value)} />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(status, status === 'in_memoriam' ? deathDate || null : null)}
              className={primaryButtonClass(ACCENT)}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MembersAdminSection() {
  const config = getAdminResourceConfig('members') as AdminResourceConfig;
  const base = '/lab-head';

  const [items, setItems] = useState<Item[]>([]);
  const [accounts, setAccounts] = useState<Record<string, AccountStatus>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const baseline = useMemo<MemberFilterState>(() => emptyMemberFilterState(), []);
  const [state, setState] = useState<MemberFilterState>(baseline);
  const patch = (next: Partial<MemberFilterState>) => setState((prev) => ({ ...prev, ...next }));
  const [axisOptions, setAxisOptions] = useState<FilterOption[]>([]);

  const [accountModal, setAccountModal] = useState<Item | null>(null);
  const [accountPassword, setAccountPassword] = useState('');
  const [statusModalItem, setStatusModalItem] = useState<Item | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [confirmed, statuses] = await Promise.all([config.api.list(), memberAccountsApi.listStatus()]);
      const map: Record<string, AccountStatus> = {};
      for (const s of statuses) map[s.member_id] = s;
      setAccounts(map);
      setItems(sortByName(confirmed as Item[]));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    researchAxesApi
      .list()
      .then((axes) => setAxisOptions(axes.map((a) => ({ value: a.id, label: a.short_title ?? a.title }))))
      .catch(() => setAxisOptions([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const institutionOptions = useMemo<FilterOption[]>(
    () =>
      Array.from(new Set(items.map((i) => i.institution as string).filter(Boolean)))
        .sort()
        .map((i) => ({ value: i, label: i })),
    [items],
  );

  const filteredItems = useMemo(
    () =>
      items
        .filter((item) => matchesMemberFilters(memberFilterRow(item), state))
        .sort((a, b) => memberName(a).localeCompare(memberName(b))),
    [items, state],
  );

  // Table 6: rows are grouped into role blocks — Professors first, down the
  // hierarchy, engineers/staff last — alphabetical within each (filteredItems
  // is already name-sorted). Same helper as the public directory. A single
  // Role filter already names the block, so its header is hidden then.
  const memberGroups = useMemo(
    () => groupMembersByRole(filteredItems, (item) => (item.category as string | null) ?? null),
    [filteredItems],
  );
  const showGroupHeadings = state.role === 'all';

  async function removeMember(id: string) {
    try {
      await config.api.remove(id);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  function openCreateAccount(item: Item) {
    setAccountPassword('');
    setAccountModal(item);
  }

  async function submitCreateAccount(e: FormEvent) {
    e.preventDefault();
    if (!accountModal) return;
    try {
      await memberAccountsApi.createAccount(accountModal.id, accountPassword);
      setAccountModal(null);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  async function saveStatus(status: MemberStatus, deathDate: string | null) {
    if (!statusModalItem) return;
    try {
      await config.api.update(statusModalItem.id, { member_status: status, death_date: deathDate });
      setStatusModalItem(null);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  /** Spec §2.4: Head of Lab can activate/deactivate any user account (login
   * access) — distinct from member_status above, which is about visibility
   * in the public directory, not login. */
  async function toggleAccountActive(item: Item, account: AccountStatus) {
    const nextActive = account.is_active === false;
    try {
      await memberAccountsApi.setActive(item.id, nextActive);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  const totalNonActive = items.filter((i) => i.member_status !== 'active').length;
  const filterInputClass = inputClass(ACCENT);

  return (
    <div>
      <SectionHeader
        accent={ACCENT}
        icon={config.icon}
        title={config.label}
        subtitle={`${items.length} ${items.length === 1 ? config.singular : config.label.toLowerCase()}${totalNonActive > 0 ? ` · ${totalNonActive} not active` : ''}`}
        actions={
          <Link href={`${base}/members/new`} className={primaryButtonClass(ACCENT)}>
            <Plus size={16} />
            Add {config.singular}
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
          searchPlaceholder="Search by name, title or email..."
          selects={buildMemberSelects(state, patch, { axes: axisOptions, institutions: institutionOptions })}
          isDirty={isMemberFilterDirty(state, baseline)}
          onReset={() => setState(baseline)}
        />
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {memberGroups.map((group) => (
                  <Fragment key={group.key}>
                    {showGroupHeadings && (
                      <tr className="border-b border-gray-200 bg-gray-50">
                        <th
                          scope="colgroup"
                          colSpan={5}
                          className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-500"
                        >
                          {group.label}
                          <span className="ml-2 font-normal normal-case tracking-normal text-gray-400">
                            {group.members.length}
                          </span>
                        </th>
                      </tr>
                    )}
                    {group.members.map((item) => (
                      <MemberRow
                        key={item.id}
                        item={item}
                        base={base}
                        account={accounts[item.id]}
                        onRemove={removeMember}
                        onCreateAccount={openCreateAccount}
                        onChangeStatus={setStatusModalItem}
                        onToggleAccountActive={toggleAccountActive}
                      />
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
            {filteredItems.length === 0 && <div className="py-16 text-center text-sm text-gray-500">No members match your search/filters.</div>}
          </div>
        </div>
      )}

      {accountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-1 text-lg font-semibold text-gray-900">Create account</h2>
            <p className="mb-4 text-sm text-gray-500">
              For {accountModal.first_name as string} {accountModal.last_name as string} ({accountModal.email as string}). The account is
              created directly, without going through email registration.
            </p>
            <form onSubmit={submitCreateAccount} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500">Password</label>
                <input required type="text" className={filterInputClass} value={accountPassword} onChange={(e) => setAccountPassword(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAccountModal(null)} className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800">
                  Cancel
                </button>
                <button type="submit" className={primaryButtonClass(ACCENT)}>
                  Create account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {statusModalItem && <StatusModal item={statusModalItem} onClose={() => setStatusModalItem(null)} onSave={saveStatus} />}
    </div>
  );
}
