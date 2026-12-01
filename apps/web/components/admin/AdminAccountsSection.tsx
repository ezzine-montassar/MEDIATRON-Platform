'use client';

import { useEffect, useMemo, useState } from 'react';
import { Crown, Search, UserCog } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { useCurrentUser } from '@/components/auth/AuthContext';
import {
  adminMembersApi,
  adminRoleApi,
  memberAccountsApi,
  type MemberApiOutFull,
  type AccountStatus,
} from '@/lib/adminApi';
import { SectionHeader } from './ui/SectionHeader';
import { inputClass } from './ui/FormChrome';
import { ConfirmDialog } from './ui/ConfirmDialog';

const ACCENT = 'slate' as const;

const AVATAR_COLORS = ['bg-cyan-500', 'bg-indigo-500', 'bg-violet-500', 'bg-amber-500', 'bg-emerald-500', 'bg-rose-500'];

function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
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

function memberName(m: MemberApiOutFull): string {
  return `${m.last_name} ${m.first_name}`.toLowerCase().trim();
}

/** Admin-only workspace for assigning the Head of Laboratory role (spec
 * Table 2: "Assign Head of Lab role" is Admin-exclusive — the Lab Head
 * cannot appoint a successor). The Admin account itself is seeded at
 * deployment, never granted in-app — this page only exposes "Make Lab
 * Head". */
export function AdminAccountsSection() {
  const currentUser = useCurrentUser();
  const [members, setMembers] = useState<MemberApiOutFull[]>([]);
  const [accounts, setAccounts] = useState<Record<string, AccountStatus>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  // Member awaiting the "appoint as Lab Head" confirmation, plus the in-flight
  // flag that keeps the dialog up with a spinner while the request runs.
  const [pendingHead, setPendingHead] = useState<MemberApiOutFull | null>(null);
  const [appointing, setAppointing] = useState(false);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [memberList, statuses] = await Promise.all([adminMembersApi.list(), memberAccountsApi.listStatus()]);
      const map: Record<string, AccountStatus> = {};
      for (const s of statuses) map[s.member_id] = s;
      setMembers(memberList);
      setAccounts(map);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  // Only full Professors may head the laboratory, so they are the only
  // candidates offered here. The sitting Lab Head is always kept in the list
  // too — so the Admin can still see / reassign who currently holds the role
  // even if that member's category was changed afterwards.
  const eligibleMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members
      .filter((m) => accounts[m.id]?.has_account)
      .filter((m) => m.category === 'professor' || accounts[m.id]?.role === 'lab_head')
      .filter((m) => {
        if (!q) return true;
        return `${m.first_name} ${m.last_name} ${m.email}`.toLowerCase().includes(q);
      })
      .sort((a, b) => memberName(a).localeCompare(memberName(b)));
  }, [members, accounts, search]);

  async function confirmMakeLabHead() {
    if (!pendingHead) return;
    setAppointing(true);
    setError(null);
    try {
      await adminRoleApi.setRole(pendingHead.id, 'lab_head');
      setPendingHead(null);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
      setPendingHead(null);
    } finally {
      setAppointing(false);
    }
  }

  const filterInputClass = inputClass(ACCENT);

  return (
    <div>
      <SectionHeader
        accent={ACCENT}
        icon={UserCog}
        title="Lab Leadership"
        subtitle={
          <>
            {eligibleMembers.length} professor{eligibleMembers.length === 1 ? '' : 's'} with an account
            <span className="mt-1 block text-xs text-gray-400">
              The Admin account is seeded at deployment and cannot be reassigned here. The Head of Laboratory can only
              be appointed from a member whose category is Professor and who already has an account.
            </span>
          </>
        }
      />

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6 flex items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search professors with an account..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${filterInputClass} w-full pl-9`}
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs font-semibold uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {eligibleMembers.map((m) => {
                const account = accounts[m.id];
                const fullName = `${m.first_name} ${m.last_name}`;
                const initials = `${m.first_name[0] ?? '?'}${m.last_name[0] ?? '?'}`.toUpperCase();
                const isSelf = m.email.toLowerCase() === currentUser.email.toLowerCase();
                return (
                  <tr key={m.id} className="border-b border-gray-100 last:border-0 hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-medium text-white ${avatarColor(fullName)}`}
                        >
                          {initials}
                        </div>
                        <span className="font-medium text-gray-900">{fullName}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">{m.email}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <AccountBadge role={account?.role ?? 'member'} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {account?.role !== 'lab_head' && m.category === 'professor' && (
                        <button
                          title={isSelf ? 'You cannot appoint yourself Head of Laboratory.' : 'Make Lab Head'}
                          onClick={() => setPendingHead(m)}
                          disabled={isSelf}
                          className="text-gray-400 transition hover:text-purple-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-gray-400"
                        >
                          <Crown size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {eligibleMembers.length === 0 && (
            <div className="py-16 text-center text-sm text-gray-500">
              {search
                ? 'No professors with an account match your search.'
                : 'No professor has an account yet — create one from the Members section first.'}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={pendingHead !== null}
        tone="purple"
        icon={Crown}
        title="Appoint Head of Laboratory"
        description={
          pendingHead && (
            <>
              <span className="font-medium text-gray-900">
                {pendingHead.first_name} {pendingHead.last_name}
              </span>{' '}
              will be appointed Head of Laboratory. The current Lab Head, if any, is automatically
              reverted to Member.
            </>
          )
        }
        confirmLabel={appointing ? 'Appointing…' : 'Appoint as Lab Head'}
        cancelLabel="Cancel"
        busy={appointing}
        onConfirm={confirmMakeLabHead}
        onCancel={() => setPendingHead(null)}
      />
    </div>
  );
}
