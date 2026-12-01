'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authApi, UserOut } from '@/lib/api';

const UserContext = createContext<UserOut | null>(null);

export function useCurrentUser(): UserOut {
  const user = useContext(UserContext);
  if (!user) {
    throw new Error('useCurrentUser must be used within <AuthGuard>');
  }
  return user;
}

/** Client-side gate for authenticated routes — the session cookie lives on
 * the API's own origin, so this must run in the browser rather than in a
 * Server Component (which only sees cookies sent to the Next.js server
 * itself). Renders `children` as normal ReactNode, not a render-prop
 * function, since functions can't cross the Server→Client Component
 * boundary. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserOut | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    authApi
      .me()
      .then(setUser)
      .catch(() => router.replace('/login'))
      .finally(() => setChecked(true));
  }, [router]);

  if (!checked || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-body-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}
