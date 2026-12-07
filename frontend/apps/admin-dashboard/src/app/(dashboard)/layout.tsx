'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { AppShell, type NavSection } from '@fincore/ui';
import {
  Activity,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  ShieldAlert,
  Store,
} from 'lucide-react';

const sections: NavSection[] = [
  {
    items: [
      { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
      { label: 'Merchants', href: '/merchants', icon: Store },
      { label: 'Transactions', href: '/transactions', icon: CreditCard },
      { label: 'Disputes', href: '/disputes', icon: ShieldAlert },
    ],
  },
  {
    title: 'Finance',
    items: [
      { label: 'Settlements', href: '/settlements', icon: Landmark },
      { label: 'Reports', href: '/reports', icon: FileSpreadsheet },
    ],
  },
  {
    title: 'Platform',
    items: [{ label: 'System health', href: '/system', icon: Activity }],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  return (
    <AppShell
      product="Admin"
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
