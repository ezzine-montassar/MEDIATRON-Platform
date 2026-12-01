'use client';

import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { authApi } from '@/lib/api';

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await authApi.logout();
    router.push('/login');
  }

  return (
    <button
      onClick={handleLogout}
      className="focus-ring flex items-center gap-1.5 rounded-sm bg-red-600 px-3 py-2 text-body-sm font-medium text-white transition hover:bg-red-700"
    >
      <LogOut className="h-4 w-4" />
      Log out
    </button>
  );
}
