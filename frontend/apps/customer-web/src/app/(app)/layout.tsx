'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { ArrowLeftRight, LogOut, Store, UserRound, Wallet } from 'lucide-react';
import { cn } from '@fincore/ui';

const navigation = [
  { name: 'Wallet', href: '/wallet', icon: Wallet },
  { name: 'Pay', href: '/payments', icon: Store },
  { name: 'Transfer', href: '/transfers', icon: ArrowLeftRight },
  { name: 'Profile', href: '/profile', icon: UserRound },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const isActive = (href: string) => pathname === href || pathname?.startsWith(href + '/');

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-6 px-4">
          <Link href="/wallet" className="flex items-center gap-2.5" aria-label="FinCore Wallet home">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-sm font-bold text-brand-400">
              F
            </span>
            <span className="text-sm font-semibold text-slate-900">FinCore Wallet</span>
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                  isActive(item.href) ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-900'
                )}
              >
                {item.name}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden max-w-[12rem] truncate text-sm text-slate-500 md:inline">{session?.user?.email}</span>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-3xl pb-24 sm:pb-10">
        {children}
      </main>

      {/* Mobile tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
        aria-label="Main"
      >
        <div className="mx-auto flex max-w-3xl justify-around">
          {navigation.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors',
                  active ? 'text-brand-700' : 'text-slate-500'
                )}
              >
                <Icon className="size-5" />
                {item.name}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
