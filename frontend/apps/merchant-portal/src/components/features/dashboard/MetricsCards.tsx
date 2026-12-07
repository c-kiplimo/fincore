'use client';

import { useSession } from 'next-auth/react';
import { Landmark, Lock, Wallet } from 'lucide-react';
import { Alert, StatsCard } from '@fincore/ui';
import { useMerchantBalances } from '@fincore/api-client/hooks';
import { formatCurrency } from '@fincore/utils';
import { merchantsApi } from '@/lib/api';

/**
 * Merchant balances from the ledger. "Payable" is everything owed to the merchant; part of it can be paid out
 * now and the rest is held back by the rolling reserve.
 */
export function MetricsCards() {
  const { data: session } = useSession();
  const merchantId = session?.user?.merchantId;
  const { data: b, isLoading, error } = useMerchantBalances(merchantsApi, merchantId ?? '', { enabled: !!merchantId });

  if (error) {
    return <Alert variant="error" title="Balances could not be loaded">Try again in a moment.</Alert>;
  }

  const currency = b?.currency ?? 'KES';
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatsCard
        title="Available for payout"
        value={b ? formatCurrency(b.availableForPayoutMinor, currency) : '—'}
        subtitle="Can be paid out now"
        icon={<Wallet />}
        loading={isLoading}
      />
      <StatsCard
        title="Reserve held"
        value={b ? formatCurrency(b.reserveMinor, currency) : '—'}
        subtitle="Released on schedule"
        icon={<Lock />}
        loading={isLoading}
      />
      <StatsCard
        title="Total balance"
        value={b ? formatCurrency(b.payableMinor + b.reserveMinor, currency) : '—'}
        subtitle="Payable plus reserve"
        icon={<Landmark />}
        loading={isLoading}
      />
    </div>
  );
}
