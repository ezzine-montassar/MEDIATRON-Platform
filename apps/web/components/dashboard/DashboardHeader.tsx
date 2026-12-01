   'use client';

import Link from 'next/link';
import { LayoutDashboard } from 'lucide-react';
import { useCurrentUser } from '@/components/auth/AuthContext';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const ADMIN_HOME_BY_ROLE: Record<string, string> = {
  admin: '/admin',
  lab_head: '/lab-head',
};

export function DashboardHeader() {
  const user = useCurrentUser();
  const adminHome = ADMIN_HOME_BY_ROLE[user.role];

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
      <div>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Member area</p>
        <h1 className="font-display text-heading-3">{user.first_name ?? user.email}</h1>
      </div>
      <div className="flex items-center gap-3">
        {adminHome && (
          <Link
            href={adminHome}
            className="focus-ring inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-body-sm font-medium text-foreground transition hover:bg-muted"
          >
            <LayoutDashboard className="h-4 w-4" /> Administration
          </Link>
        )}
        <LogoutButton />
        <ThemeToggle />
      </div>
    </header>
  );
}
