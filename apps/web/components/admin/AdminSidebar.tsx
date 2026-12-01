'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, LayoutDashboard, ShieldCheck, UserCog } from 'lucide-react';
import { adminResourceConfigs } from '@/lib/adminResourceConfigs';
import { fetchPendingGroups } from '@/lib/pendingApprovals';

export function AdminSidebar({ role }: { role: 'admin' | 'lab_head' }) {
  const pathname = usePathname();
  const base = role === 'admin' ? '/admin' : '/lab-head';
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (role !== 'lab_head') return;
    let cancelled = false;
    fetchPendingGroups()
      .then((groups) => {
        if (!cancelled) setPendingCount(groups.reduce((sum, g) => sum + g.items.length, 0));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [role]);

  const links = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, href: base, exact: true, badge: 0 },
    ...(role === 'lab_head'
      ? [
          {
            key: 'pending',
            label: 'Pending Approvals',
            icon: ShieldCheck,
            href: `${base}/pending`,
            exact: false,
            badge: pendingCount,
          },
        ]
      : []),
    ...(role === 'lab_head'
      ? [{ key: 'publications', label: 'Publications', icon: BookOpen, href: `${base}/publications`, exact: false, badge: 0 }]
      : []),
    ...adminResourceConfigs
      .filter((c) => c.roles.includes(role))
      .map((c) => ({
        key: c.key,
        label: c.label,
        icon: c.icon,
        href: `${base}/${c.key}`,
        exact: false,
        badge: 0,
      })),
    ...(role === 'admin'
      ? [{ key: 'lab-leadership', label: 'Lab Leadership', icon: UserCog, href: `${base}/lab-leadership`, exact: false, badge: 0 }]
      : []),
  ];

  return (
    <aside className="group/rail relative z-20 flex h-full w-20 shrink-0 flex-col overflow-hidden border-r border-white/5 bg-abyss-950 transition-[width] duration-300 ease-out hover:w-80">
      {/* Hovering anywhere in the rail (not just the logo) widens the whole
          sidebar via the plain self-hover above — the wordmark below just
          reacts to that same state through the named `group/rail`. */}
      {/* Same mark + colors as the public homepage's logo over the dark hero
          (Logo variant="light" — see components/ui/Logo.tsx): green hexagon,
          navy glyph, white wordmark. Hand-rolled rather than reusing <Logo>
          so the wordmark alone can fade in with the rail, independently of
          the icon. */}
      <Link href="/" className="flex shrink-0 items-center gap-1.5 pl-6 pr-3.5 py-7">
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" className="shrink-0">
          <polygon points="17,1 31,9 31,25 17,33 3,25 3,9" className="fill-primary" />
          <path
            d="M9 23V11l8 7 8-7v12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-abyss-950"
            fill="none"
          />
        </svg>
        <span className="flex flex-col items-center whitespace-nowrap leading-none opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100">
          <span className="font-display text-base font-semibold text-mist-50">MEDIATRON</span>
          <span className="font-mono text-[0.45rem] uppercase tracking-wide text-mist-300">Networks &amp; Telecom</span>
        </span>
      </Link>

      {/* No horizontal padding here — each item's icon lives in its own
          fixed w-20 column below, the same width as the collapsed rail, so
          the glyph always sits dead-center between the rail's two borders
          regardless of hover state (rather than drifting off-center once
          asymmetric padding was applied for the label's sake). justify-center
          centers the whole icon stack vertically in the space between the
          logo above and the rail's bottom edge, instead of hugging the top. */}
      <nav className="flex flex-1 flex-col items-stretch justify-center gap-4">
        {/* The icon's column never resizes or moves — only the label (and
            the badge that rides with it) fades in as the rail grows via the
            aside's own hover above. Hovering a specific icon additionally
            flips it to a white pill with blue icon+label so the focused item
            stays legible. */}
        {links.map((link) => {
          const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
          const Icon = link.icon;
          return (
            <div key={link.key} className="relative w-full shrink-0">
              <Link
                href={link.href}
                title={link.label}
                className={`group/item relative flex h-12 w-full items-center overflow-hidden whitespace-nowrap text-base font-bold transition-colors duration-150 ${
                  active ? 'text-abyss-950' : 'text-mist-300 hover:text-abyss-900'
                }`}
              >
                {/* Visual pill sits behind the icon/label, inset from the
                    Link's own edges so it never touches the rail's left or
                    right border — the Link itself stays full-width as the
                    hit target. */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-3 right-3 rounded-full transition-colors duration-150 ${
                    active ? 'bg-primary' : 'bg-transparent group-hover/item:bg-mist-50'
                  }`}
                />
                <span className="relative z-10 flex h-full w-20 shrink-0 items-center justify-center">
                  <Icon size={20} />
                </span>
                {/* Label + its badge share the remaining width once the rail
                    expands, with the badge pinned to the end of this row via
                    justify-between — kept pr-6 away from the rail's right
                    border instead of overlapping it. */}
                <span className="relative z-10 flex flex-1 items-center justify-between gap-3 pr-6 opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100">
                  <span className="truncate">{link.label}</span>
                  {link.badge > 0 && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {link.badge}
                    </span>
                  )}
                </span>
              </Link>
              {link.badge > 0 && (
                // Collapsed-rail indicator only — sits in the icon column's
                // top-right corner, clear of the glyph itself (icon is
                // centered in the 80px column, so this starts right where
                // it ends), then fades out once the inline badge above takes
                // over on hover.
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-0.5 text-[9px] font-bold text-white ring-2 ring-abyss-950 transition-opacity duration-150 group-hover/rail:opacity-0"
                >
                  {link.badge}
                </span>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
