'use client';

import { Suspense, useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { Alert, Button, Input } from '@fincore/ui';

function safeCallbackUrl(value: string | null): string {
  // Only follow same-site relative paths, never an absolute URL from the query string.
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/dashboard';
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const result = await signIn('credentials', { email, password, redirect: false });
      if (result?.error) {
        setError(
          result.error === 'CredentialsSignin'
            ? 'Incorrect email or password.'
            : 'Sign-in failed. Check that this is a administrator account and try again.'
        );
        return;
      }
      router.push(safeCallbackUrl(searchParams.get('callbackUrl')));
      router.refresh();
    } catch {
      setError('Could not reach the server. Try again in a moment.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && <Alert variant="error">{error}</Alert>}
      <Input
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        leading={<Mail />}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={isLoading}
      />
      <Input
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        leading={<Lock />}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        disabled={isLoading}
      />
      <Button type="submit" size="lg" className="w-full" loading={isLoading} disabled={!email || !password}>
        Sign in
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -left-24 top-1/3 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 font-bold text-brand-950">F</span>
          <span className="text-lg font-semibold">FinCore</span>
        </div>
        <div className="relative mt-auto max-w-md">
          <p className="text-3xl font-semibold leading-tight tracking-tight text-balance">Operate the platform with a ledger that always balances.</p>
          <p className="mt-4 text-slate-400">Merchants, payments, disputes, settlements and service health in one place.</p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
              Double-entry ledger behind every movement
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
              Live health of every service
            </li>
            <li className="flex items-center gap-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
              Settlement and dispute workflows
            </li>
          </ul>
        </div>
      </aside>

      <main className="flex items-center justify-center bg-white px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950 font-bold text-brand-400">F</span>
            <span className="text-lg font-semibold text-slate-900">FinCore</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in to the admin console</h1>
          <p className="mt-2 text-sm text-slate-500">Use your platform administrator account.</p>
          <div className="mt-8">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-8 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Sessions are encrypted and end after one hour.
          </p>
        </div>
      </main>
    </div>
  );
}
