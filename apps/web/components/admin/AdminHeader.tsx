'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Globe, LogOut, UserRound } from 'lucide-react';
import { useCurrentUser } from '@/components/auth/AuthContext';
import { authApi, membersApi } from '@/lib/api';
import { adminResourceConfigs } from '@/lib/adminResourceConfigs';
import { InitialsAvatar } from '@/components/members/InitialsAvatar';

/** Hover/focus label for one of the header's icon buttons — CSS-only (no
 * JS state) since the trigger is always the icon button itself, which is
 * already focusable. Styled with the admin panel's own fixed white/gray
 * palette rather than the site's dark-mode-aware tokens, since this header
 * always renders light regardless of the visitor site's theme toggle. */
function HeaderTooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group/tooltip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 w-max -translate-x-1/2 whitespace-nowrap rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 opacity-0 shadow-lg transition-opacity duration-150 group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

const STATIC_TITLES: Record<string, string> = {
  pending: 'Pending Approvals',
  publications: 'Publications',
  'lab-leadership': 'Lab Leadership',
};

/** Derives a page title from the URL instead of threading a title prop
 * through every admin page — e.g. /lab-head/members(/...) -> "Members". */
function useSectionTitle(base: string): string {
  const pathname = usePathname();
  if (pathname === base) return 'Dashboard';
  const segment = pathname.slice(base.length + 1).split('/')[0];
  return STATIC_TITLES[segment] ?? adminResourceConfigs.find((c) => c.key === segment)?.label ?? 'Dashboard';
}

export function AdminHeader() {
  const user = useCurrentUser();
  const router = useRouter();
  const base = user.role === 'admin' ? '/admin' : '/lab-head';
  const title = useSectionTitle(base);
  const displayName = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email;
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoFrame, setPhotoFrame] = useState({ x: 50, y: 50, zoom: 1 });

  useEffect(() => {
    if (!user.has_member_profile) return;
    let cancelled = false;
    membersApi
      .me()
      .then((m) => {
        if (cancelled) return;
        setPhotoUrl(m.photo_url);
        setPhotoFrame({ x: m.photo_position_x, y: m.photo_position_y, zoom: m.photo_zoom });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user.has_member_profile]);

  async function handleLogout() {
    await authApi.logout();
    router.push('/login');
  }

  return (
    <header className="flex shrink-0 items-center justify-between border-b border-gray-200 bg-white px-8 py-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-gray-400">
          {user.role === 'admin' ? 'Administration' : 'Lab Head workspace'}
        </p>
        <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 p-2">
        <HeaderTooltip label="View public site">
          <Link
            href="/"
            aria-label="View public site"
            className="focus-ring flex h-12 w-12 items-center justify-center rounded-full text-gray-500 transition hover:bg-white hover:text-gray-900 hover:shadow-sm"
          >
            <Globe size={22} />
          </Link>
        </HeaderTooltip>
        {user.has_member_profile && (
          <HeaderTooltip label="My member area">
            <Link
              href="/dashboard"
              aria-label="My member area"
              className="focus-ring flex h-12 w-12 items-center justify-center rounded-full text-gray-500 transition hover:bg-white hover:text-gray-900 hover:shadow-sm"
            >
              <UserRound size={22} />
            </Link>
          </HeaderTooltip>
        )}
        <HeaderTooltip label="Log out">
          <button
            onClick={handleLogout}
            aria-label="Log out"
            className="focus-ring flex h-12 w-12 items-center justify-center rounded-full text-gray-500 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={22} />
          </button>
        </HeaderTooltip>
        <HeaderTooltip label={displayName}>
          <InitialsAvatar
            name={displayName}
            photoUrl={photoUrl ?? undefined}
            photoPositionX={photoFrame.x}
            photoPositionY={photoFrame.y}
            photoZoom={photoFrame.zoom}
            size="header"
            className="ml-1"
          />
        </HeaderTooltip>
      </div>
    </header>
  );
}
