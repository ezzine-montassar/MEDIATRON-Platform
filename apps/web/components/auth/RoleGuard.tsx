'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AuthGuard, useCurrentUser } from './AuthContext';

export const HOME_BY_ROLE: Record<string, string> = {
  admin: '/admin',
  lab_head: '/lab-head',
  member: '/dashboard',
};

function RoleCheck({ allow, children }: { allow: string[]; children: ReactNode }) {
  const user = useCurrentUser();
  const router = useRouter();
  const allowed = allow.includes(user.role);

  useEffect(() => {
    if (!allowed) {
      router.replace(HOME_BY_ROLE[user.role] ?? '/dashboard');
    }
  }, [allowed, router, user.role]);

  if (!allowed) return null;
  return <>{children}</>;
}

/** Same as AuthGuard, plus a role check — wrong-role users get bounced to
 * their own dashboard instead of seeing someone else's. */
export function RoleGuard({ allow, children }: { allow: string[]; children: ReactNode }) {
  return (
    <AuthGuard>
      <RoleCheck allow={allow}>{children}</RoleCheck>
    </AuthGuard>
  );
}

function MemberProfileCheck({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  const router = useRouter();

  useEffect(() => {
    if (!user.has_member_profile) {
      router.replace(HOME_BY_ROLE[user.role] ?? '/login');
    }
  }, [user.has_member_profile, user.role, router]);

  if (!user.has_member_profile) return null;
  return <>{children}</>;
}

/** Gate for the member self-service dashboard: the seeded Admin account
 * (spec Table 1: "Seeded at deployment") has no `members` row, so there's no
 * profile, publications, etc. to manage there — bounce it to /admin. */
export function MemberProfileGuard({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <MemberProfileCheck>{children}</MemberProfileCheck>
    </AuthGuard>
  );
}
