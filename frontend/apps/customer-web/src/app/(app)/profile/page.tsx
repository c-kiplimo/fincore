'use client';

import { useSession, signOut } from 'next-auth/react';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Skeleton } from '@fincore/ui';
import { useIndividual } from '@fincore/api-client/hooks';
import { formatCurrency, formatDate } from '@fincore/utils';
import { walletsApi } from '@/lib/api';
import { useCurrentWallet } from '@/lib/useCurrentWallet';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-slate-200 last:border-b-0">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-sm font-medium text-right">{value}</span>
    </div>
  );
}

export default function ProfilePage() {
  const { data: session } = useSession();
  const user = session?.user;
  const individualId = user?.individualId;

  const { data: individual, isLoading: individualLoading } = useIndividual(walletsApi, individualId ?? '', {
    enabled: !!individualId,
  });
  const { wallets, isLoading: walletsLoading } = useCurrentWallet();

  const displayName = individual?.name ?? user?.name ?? 'Customer';

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-slate-600 mt-1">Your account and wallets</p>
      </div>

      <Card>
        <CardContent className="p-6">
          {individualLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <>
              <div className="flex items-center gap-4 mb-6">
                <div className="h-16 w-16 rounded-full bg-brand-700 flex items-center justify-center text-white text-2xl font-semibold">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{displayName}</h2>
                  <p className="text-sm text-slate-600">{user?.email}</p>
                </div>
              </div>
              <Row label="Customer ID" value={<span className="font-mono">{individualId ?? '—'}</span>} />
              {individual && (
                <>
                  <Row label="Country" value={individual.country} />
                  <Row label="Legal entity" value={individual.entityId} />
                  {individual.createdAt && (
                    <Row label="Member since" value={formatDate(individual.createdAt)} />
                  )}
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Wallets</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {walletsLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : wallets.length === 0 ? (
            <p className="text-center py-6 text-sm text-slate-500">No wallets yet</p>
          ) : (
            wallets.map((wallet) => (
              <div
                key={wallet.id}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200"
              >
                <div>
                  <div className="text-sm font-medium">
                    {wallet.currency} · {wallet.kind === 'MAIN' ? 'Main' : 'Savings'}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">{wallet.id}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">{formatCurrency(wallet.balanceMinor, wallet.currency)}</div>
                  <Badge variant={wallet.status === 'ACTIVE' ? 'completed' : 'failed'} className="mt-1">
                    {wallet.status}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Button variant="danger" className="w-full" onClick={() => signOut({ callbackUrl: '/login' })}>
        Sign Out
      </Button>
    </div>
  );
}
