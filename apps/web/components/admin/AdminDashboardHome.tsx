'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  BookOpen,
  FolderKanban,
  Newspaper,
  Briefcase,
  UserPlus,
  FilePlus,
  ShieldCheck,
  UserCog,
  type LucideIcon,
} from 'lucide-react';
import { useCurrentUser } from '@/components/auth/AuthContext';
import { adminMembersApi, adminProjectsApi, adminNewsApi, adminOpportunitiesApi, type MemberApiOutFull, type NewsApiOut } from '@/lib/adminApi';
import { publicationsApi } from '@/lib/api';
import { ACCENT_THEMES } from '@/lib/adminTheme';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';

interface LabHeadCounts {
  members: number;
  publications: number;
  publicationsPending: number;
  projects: number;
  news: number;
  opportunitiesOpen: number;
}

interface AdminCounts {
  news: number;
}

function LabHeadHome({ fullName }: { fullName: string }) {
  const [counts, setCounts] = useState<LabHeadCounts | null>(null);
  const [recentMembers, setRecentMembers] = useState<MemberApiOutFull[]>([]);
  const [recentNews, setRecentNews] = useState<NewsApiOut[]>([]);
  const [loading, setLoading] = useState(true);
  const reqIdRef = useRef(0);

  const load = useCallback(() => {
    const reqId = ++reqIdRef.current;
    Promise.all([
      adminMembersApi.list(),
      publicationsApi.count(),
      adminProjectsApi.list(),
      adminNewsApi.list(),
      adminOpportunitiesApi.list(),
    ])
      .then(([members, publicationCount, projects, news, opportunities]) => {
        if (reqId !== reqIdRef.current) return;
        setCounts({
          members: members.length,
          publications: publicationCount.confirmed,
          publicationsPending: publicationCount.pending,
          projects: projects.length,
          news: news.length,
          opportunitiesOpen: opportunities.filter((p) => p.open_status === 'open').length,
        });
        setRecentMembers([...members].slice(-5).reverse());
        setRecentNews([...news].slice(-5).reverse());
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh when the tab refocuses so content another role changed elsewhere
  // (e.g. an Admin withdrawing an event they submitted) doesn't sit stale here.
  useRefreshOnFocus(load);

  const stats: { label: string; value: number | undefined; pending?: number; icon: LucideIcon; href: string; bg: string; color: string; ring: string }[] = [
    { label: 'Members', value: counts?.members, icon: Users, href: '/lab-head/members', bg: ACCENT_THEMES.indigo.iconBg, color: ACCENT_THEMES.indigo.iconText, ring: ACCENT_THEMES.indigo.cardHover },
    { label: 'Publications', value: counts?.publications, pending: counts?.publicationsPending, icon: BookOpen, href: '/lab-head/publications', bg: ACCENT_THEMES.cyan.iconBg, color: ACCENT_THEMES.cyan.iconText, ring: ACCENT_THEMES.cyan.cardHover },
    { label: 'Projects', value: counts?.projects, icon: FolderKanban, href: '/lab-head/projects', bg: ACCENT_THEMES.violet.iconBg, color: ACCENT_THEMES.violet.iconText, ring: ACCENT_THEMES.violet.cardHover },
    { label: 'Events', value: counts?.news, icon: Newspaper, href: '/lab-head/events', bg: ACCENT_THEMES.orange.iconBg, color: ACCENT_THEMES.orange.iconText, ring: ACCENT_THEMES.orange.cardHover },
    { label: 'Opportunities', value: counts?.opportunitiesOpen, icon: Briefcase, href: '/lab-head/opportunities', bg: ACCENT_THEMES.sky.iconBg, color: ACCENT_THEMES.sky.iconText, ring: ACCENT_THEMES.sky.cardHover },
  ];

  const quickActions: { label: string; description: string; href: string; icon: LucideIcon; bg: string; color: string }[] = [
    { label: 'Add Member', description: 'Add a new lab member', href: '/lab-head/members/new', icon: UserPlus, bg: ACCENT_THEMES.indigo.iconBg, color: ACCENT_THEMES.indigo.iconText },
    { label: 'Add Publication', description: 'Add a new publication', href: '/lab-head/publications/new', icon: FilePlus, bg: ACCENT_THEMES.cyan.iconBg, color: ACCENT_THEMES.cyan.iconText },
    { label: 'Add Event', description: 'Publish an event, seminar, or announcement', href: '/lab-head/events/new', icon: Newspaper, bg: ACCENT_THEMES.orange.iconBg, color: ACCENT_THEMES.orange.iconText },
    { label: 'Content Approvals', description: 'Review pending submissions', href: '/lab-head/pending', icon: ShieldCheck, bg: 'bg-amber-100', color: 'text-amber-600' },
  ];

  return (
    <div className="flex min-h-full flex-col gap-10">
      <div>
        <h1 className="text-4xl font-semibold text-gray-900">Welcome back, {fullName}</h1>
        <p className="mt-2 text-lg text-gray-500">Manage lab content and members</p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className={`flex items-center gap-5 rounded-xl border border-gray-200 bg-white p-8 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${stat.ring}`}
          >
            <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg ${stat.bg}`}>
              <stat.icon size={32} className={stat.color} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-4xl font-semibold text-gray-900">{stat.value ?? (loading ? '—' : 0)}</p>
                {!!stat.pending && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    +{stat.pending} pending
                  </span>
                )}
              </div>
              <p className="text-base text-gray-500">{stat.label}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-1 gap-8 lg:grid-cols-2 xl:grid-cols-3">
        <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="mb-8 text-xl font-semibold text-gray-900">Recent Members</h2>
          {loading ? (
            <p className="text-base text-gray-500">Loading...</p>
          ) : recentMembers.length === 0 ? (
            <p className="text-base text-gray-500">No members yet.</p>
          ) : (
            <ul className="flex-1 space-y-2">
              {recentMembers.map((m) => (
                <li key={m.id}>
                  <Link
                    href={`/lab-head/members/${m.id}/edit`}
                    className="flex items-center gap-5 rounded-lg border border-transparent px-3 py-3 -mx-3 transition-all duration-200 hover:border-gray-200 hover:bg-gray-50 hover:shadow-md"
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-xl font-medium text-white">
                      {m.first_name[0]}
                      {m.last_name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xl font-medium text-gray-900">
                        {m.first_name} {m.last_name}
                      </p>
                      <p className="truncate text-lg text-gray-500">{m.category ?? m.grade ?? '—'}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="mb-8 text-xl font-semibold text-gray-900">Recent Events</h2>
          {loading ? (
            <p className="text-base text-gray-500">Loading...</p>
          ) : recentNews.length === 0 ? (
            <p className="text-base text-gray-500">No events yet.</p>
          ) : (
            <ul className="flex-1 space-y-2">
              {recentNews.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/lab-head/events/${n.id}/edit`}
                    className="flex items-center gap-5 rounded-lg border border-transparent px-3 py-3 -mx-3 transition-all duration-200 hover:border-gray-200 hover:bg-gray-50 hover:shadow-md"
                  >
                    {n.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={n.image_url} alt="" className="h-16 w-16 shrink-0 rounded-lg border border-gray-100 object-cover" />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
                        <Newspaper size={24} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xl font-medium text-gray-900">{n.title}</p>
                      <p className="truncate text-lg text-gray-500">{n.news_date}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="mb-8 text-xl font-semibold text-gray-900">Quick Actions</h2>
          <div className="flex-1 space-y-4">
            {quickActions.map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className="flex items-center gap-5 rounded-lg border border-transparent px-5 py-5 transition-all duration-200 hover:-translate-y-1 hover:border-gray-200 hover:bg-gray-50 hover:shadow-md"
              >
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg ${action.bg}`}>
                  <action.icon size={28} className={action.color} />
                </div>
                <div>
                  <p className="text-xl font-medium text-gray-900">{action.label}</p>
                  <p className="text-lg text-gray-500">{action.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminHome({ fullName }: { fullName: string }) {
  const [counts, setCounts] = useState<AdminCounts | null>(null);
  const [recentNews, setRecentNews] = useState<NewsApiOut[]>([]);
  const [loading, setLoading] = useState(true);
  const reqIdRef = useRef(0);

  const load = useCallback(() => {
    const reqId = ++reqIdRef.current;
    Promise.all([adminNewsApi.list(), adminNewsApi.listPending()])
      .then(([confirmed, pending]) => {
        if (reqId !== reqIdRef.current) return;
        // `list()` already includes `pending_delete` rows, which `listPending()`
        // returns too — de-dupe so they're neither double-counted nor rendered
        // with a duplicate React key.
        const pendingIds = new Set(pending.map((p) => p.id));
        const confirmedOnly = confirmed.filter((n) => !pendingIds.has(n.id));
        setCounts({ news: confirmedOnly.length + pending.length });
        // Pending submissions first (they still need the lab head), then the
        // most recent confirmed events — so an event the admin just submitted
        // stays visible instead of seeming to vanish until it's approved.
        setRecentNews([...pending, ...[...confirmedOnly].reverse()].slice(0, 5));
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A withdrawn submission is hard-deleted server-side; refetch on refocus so
  // it drops out of "Recent Events" here without a manual reload.
  useRefreshOnFocus(load);

  const stats: { label: string; value: number | undefined; icon: LucideIcon; href: string; bg: string; color: string; ring: string }[] = [
    { label: 'Events', value: counts?.news, icon: Newspaper, href: '/admin/events', bg: ACCENT_THEMES.orange.iconBg, color: ACCENT_THEMES.orange.iconText, ring: ACCENT_THEMES.orange.cardHover },
  ];

  const quickActions: { label: string; description: string; href: string; icon: LucideIcon; bg: string; color: string }[] = [
    { label: 'Add Event', description: 'Publish an event, seminar, or announcement on behalf of the faculty', href: '/admin/events/new', icon: FilePlus, bg: ACCENT_THEMES.orange.iconBg, color: ACCENT_THEMES.orange.iconText },
    { label: 'Lab Leadership', description: 'Appoint the Head of Laboratory', href: '/admin/lab-leadership', icon: UserCog, bg: ACCENT_THEMES.slate.iconBg, color: ACCENT_THEMES.slate.iconText },
  ];

  return (
    <div className="flex min-h-full flex-col gap-10">
      <div>
        <h1 className="text-4xl font-semibold text-gray-900">Welcome back, {fullName}</h1>
        <p className="mt-2 text-lg text-gray-500">Publish events and announcements on behalf of the faculty</p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className={`flex items-center gap-5 rounded-xl border border-gray-200 bg-white p-8 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${stat.ring}`}
          >
            <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg ${stat.bg}`}>
              <stat.icon size={32} className={stat.color} />
            </div>
            <div>
              <p className="text-4xl font-semibold text-gray-900">{stat.value ?? (loading ? '—' : 0)}</p>
              <p className="text-base text-gray-500">{stat.label}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="mb-8 text-xl font-semibold text-gray-900">Recent Events</h2>
          {loading ? (
            <p className="text-base text-gray-500">Loading...</p>
          ) : recentNews.length === 0 ? (
            <p className="text-base text-gray-500">No events yet.</p>
          ) : (
            <ul className="flex-1 space-y-8">
              {recentNews.map((n) => (
                <li key={n.id} className="flex items-center gap-5">
                  {n.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.image_url} alt="" className="h-16 w-16 shrink-0 rounded-lg border border-gray-100 object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
                      <Newspaper size={24} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xl font-medium text-gray-900">
                      {n.title}
                      {n.status !== 'confirmed' && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-medium text-amber-800">
                          Pending review
                        </span>
                      )}
                    </p>
                    <p className="truncate text-lg text-gray-500">{n.news_date}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="mb-8 text-xl font-semibold text-gray-900">Quick Actions</h2>
          <div className="flex-1 space-y-4">
            {quickActions.map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className="flex items-center gap-5 rounded-lg border border-transparent px-5 py-5 transition-all duration-200 hover:-translate-y-1 hover:border-gray-200 hover:bg-gray-50 hover:shadow-md"
              >
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg ${action.bg}`}>
                  <action.icon size={28} className={action.color} />
                </div>
                <div>
                  <p className="text-xl font-medium text-gray-900">{action.label}</p>
                  <p className="text-lg text-gray-500">{action.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardHome({ role }: { role: 'admin' | 'lab_head' }) {
  const user = useCurrentUser();
  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email;

  return role === 'admin' ? <AdminHome fullName={fullName} /> : <LabHeadHome fullName={fullName} />;
}
