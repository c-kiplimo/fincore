import * as React from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { cn } from '../utils/cn';

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export interface AppShellUser {
  name?: string | null;
  email?: string | null;
  role?: string | null;
}

/** Any link component that takes `href`, `className` and children (for example Next.js `Link`). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LinkComponent = React.ElementType<any>;

export interface AppShellProps {
  /** Product area shown under the logo, e.g. "Merchant" or "Admin". */
  product: string;
  sections: NavSection[];
  pathname: string;
  user?: AppShellUser;
  onSignOut?: () => void;
  /** The router's link component (Next.js `Link`). */
  linkComponent: LinkComponent;
  /** Optional element shown on the right of the top bar, e.g. an environment badge. */
  topbarSlot?: React.ReactNode;
  children: React.ReactNode;
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + '/');
}

function Logo({ product }: { product: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm font-bold text-brand-950">
        F
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-white">FinCore</p>
        <p className="text-xs text-slate-400">{product}</p>
      </div>
    </div>
  );
}

function initials(user?: AppShellUser) {
  const source = user?.name || user?.email || '?';
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

/** Application frame: dark sidebar navigation, top bar with the signed-in user, responsive mobile drawer. */
export function AppShell({
  product,
  sections,
  pathname,
  user,
  onSignOut,
  linkComponent: Link,
  topbarSlot,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const current = sections.flatMap((s) => s.items).find((item) => isActive(pathname, item.href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4" aria-label="Main">
      {sections.map((section, i) => (
        <div key={section.title ?? i}>
          {section.title && (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {section.title}
            </p>
          )}
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      active ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    )}
                  >
                    <Icon
                      className={cn('size-4 shrink-0', active ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300')}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const userPanel = user && (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
          {initials(user)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{user.name || user.email}</p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
        </div>
        {onSignOut && (
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-950 lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo product={product} />
        </div>
        {nav}
        {userPanel}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-72 max-w-[85%] flex-col bg-slate-950">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo product={product} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="size-5" />
              </button>
            </div>
            {nav}
            {userPanel}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="-ml-1 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="size-5" />
          </button>
          <p className="text-sm font-medium text-slate-900">{current?.label ?? product}</p>
          <div className="ml-auto flex items-center gap-3">
            {topbarSlot}
            {user?.role && (
              <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 sm:inline">
                {user.role.charAt(0) + user.role.slice(1).toLowerCase()}
              </span>
            )}
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
