'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { AppShell, type NavSection } from '@fincore/ui';
import {
  CreditCard,
  FileSpreadsheet,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LineChart,
  ShieldAlert,
  UserRound,
  Webhook,
} from 'lucide-react';

const sections: NavSection[] = [
  {
    items: [
      { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
      { label: 'Transactions', href: '/transactions', icon: CreditCard },
      { label: 'Payouts', href: '/payouts', icon: Landmark },
      { label: 'Disputes', href: '/disputes', icon: ShieldAlert },
    ],
  },
  {
    title: 'Insights',
    items: [
      { label: 'Analytics', href: '/analytics', icon: LineChart },
      { label: 'Reports', href: '/reports', icon: FileSpreadsheet },
    ],
  },
  {
    title: 'Settings',
    items: [
      { label: 'Developers', href: '/settings/api-keys', icon: KeyRound },
      { label: 'Webhooks', href: '/settings/webhooks', icon: Webhook },
      { label: 'Account', href: '/settings/profile', icon: UserRound },
    ],
  },
];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <AppShell
      product="Merchant"
      sections={sections}
      pathname={pathname ?? ''}
      linkComponent={Link}
      user={session?.user ? { name: session.user.name, email: session.user.email, role: session.user.role } : undefined}
      onSignOut={() => signOut({ callbackUrl: '/login' })}
    >
      {children}
    </AppShell>
  );
}
