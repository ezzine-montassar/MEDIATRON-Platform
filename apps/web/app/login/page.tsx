'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { authApi, ApiError } from '@/lib/api';
import { HOME_BY_ROLE } from '@/components/auth/RoleGuard';

const inputClass =
  'focus-ring w-full rounded-full border border-white/25 bg-white/10 py-2.5 pl-10 pr-3.5 text-body-sm text-white placeholder:text-gray-300/80 backdrop-blur-sm';

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.loginStart(email, password);
      setInfo(res.message);
      setStep('code');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'An error occurred.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await authApi.loginVerify(email, code);
      router.push(HOME_BY_ROLE[user.role] ?? '/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'An error occurred.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/20 bg-white/10 p-8 shadow-2xl shadow-black/40 backdrop-blur-xl">
      <div className="mb-6 flex justify-center">
        <div className="rounded-xl bg-abyss-950/70 px-4 py-2.5 text-white">
          <Logo variant="light" />
        </div>
      </div>
      <h1 className="text-center font-display text-heading-1 text-white">Sign in</h1>

      {step === 'password' && (
        <form onSubmit={handleStart} className="mt-6 space-y-4">
          <label className="block">
            <span className="font-mono text-label uppercase tracking-wider text-white/60">Email</span>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
              <input
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="firstname.lastname@supcom.tn"
                className={inputClass}
              />
            </div>
          </label>

          <label className="block">
            <span className="font-mono text-label uppercase tracking-wider text-white/60">Password</span>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
              <input
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </label>

          {error && <p className="text-body-sm text-red-300">{error}</p>}

          <Button type="submit" className="w-full rounded-full" disabled={loading}>
            {loading ? 'Verifying...' : 'Continue'}
          </Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={handleVerify} className="mt-6 space-y-4">
          {info && <p className="text-body-sm text-white/80">{info}</p>}

          <label className="block">
            <span className="font-mono text-label uppercase tracking-wider text-white/60">
              Code received by email
            </span>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
              <input
                type="text"
                inputMode="numeric"
                required
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className={`${inputClass} tracking-widest`}
              />
            </div>
          </label>

          {error && <p className="text-body-sm text-red-300">{error}</p>}

          <Button type="submit" className="w-full rounded-full" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
      )}

      <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-body-sm text-white/70">
        <span>Don&apos;t have an account yet?</span>
        <Link href="/register" className="font-medium text-white underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
