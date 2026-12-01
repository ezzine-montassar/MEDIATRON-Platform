'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { authApi, ApiError } from '@/lib/api';

const inputClass =
  'focus-ring w-full rounded-full border border-white/25 bg-white/10 py-2.5 pl-10 pr-3.5 text-body-sm text-white placeholder:text-gray-300/80 backdrop-blur-sm';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.registerStart(email);
      if (res.status === 'account_exists') {
        router.push('/login');
        return;
      }
      setInfo(res.message);
      setSent(true);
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
      <h1 className="text-center font-display text-heading-1 text-white">Create account</h1>

      {sent ? (
        <div className="mt-6 space-y-4 text-center">
          <p className="text-body-sm text-white/80">{info}</p>
          <p className="text-body-sm text-white/60">
            Click the link in that email to confirm your account — it stays valid for 24 hours.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="font-mono text-label uppercase tracking-wider text-white/60">Member email</span>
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

          {error && <p className="text-body-sm text-red-300">{error}</p>}

          <Button type="submit" className="w-full rounded-full" disabled={loading}>
            {loading ? 'Sending...' : 'Send verification link'}
          </Button>
        </form>
      )}

      <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-body-sm text-white/70">
        <span>Already have an account?</span>
        <Link href="/login" className="font-medium text-white underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
