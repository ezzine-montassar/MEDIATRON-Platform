'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { authApi, ApiError } from '@/lib/api';

const inputClass =
  'focus-ring w-full rounded-full border border-white/25 bg-white/10 py-2.5 pl-10 pr-3.5 text-body-sm text-white placeholder:text-gray-300/80 backdrop-blur-sm';

function VerifyForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authApi.registerComplete(token, password);
      router.push('/dashboard/profile');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'An error occurred.');
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return <p className="mt-6 text-center text-body-sm text-red-300">Missing or invalid verification link.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <p className="text-center text-body-sm text-white/70">
        Your email is confirmed — choose a password to activate your account.
      </p>

      <label className="block">
        <span className="font-mono text-label uppercase tracking-wider text-white/60">Choose a password</span>
        <div className="relative mt-1.5">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className={inputClass}
          />
        </div>
      </label>

      <label className="block">
        <span className="font-mono text-label uppercase tracking-wider text-white/60">Confirm password</span>
        <div className="relative mt-1.5">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className={inputClass}
          />
        </div>
      </label>

      {error && <p className="text-body-sm text-red-300">{error}</p>}

      <Button type="submit" className="w-full rounded-full" disabled={loading}>
        {loading ? 'Activating...' : 'Activate account'}
      </Button>
    </form>
  );
}

export default function RegisterVerifyPage() {
  return (
    <div className="rounded-2xl border border-white/20 bg-white/10 p-8 shadow-2xl shadow-black/40 backdrop-blur-xl">
      <div className="mb-6 flex justify-center">
        <div className="rounded-xl bg-abyss-950/70 px-4 py-2.5 text-white">
          <Logo variant="light" />
        </div>
      </div>
      <h1 className="text-center font-display text-heading-1 text-white">Confirm your account</h1>

      <Suspense fallback={null}>
        <VerifyForm />
      </Suspense>
    </div>
  );
}
