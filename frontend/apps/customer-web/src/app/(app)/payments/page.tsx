'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle, Button, Input, Skeleton } from '@fincore/ui';
import { usePayMerchant, useTransferHistory } from '@fincore/api-client/hooks';
import { formatCurrency, formatRelativeDate } from '@fincore/utils';
import { walletsApi } from '@/lib/api';
import { useCurrentWallet } from '@/lib/useCurrentWallet';

interface RecentMerchant {
  id: string;
  lastPaid: string;
  lastAmountMinor: number;
}

export default function PaymentsPage() {
  const { wallet, walletId, isLoading: walletLoading } = useCurrentWallet();
  const currency = wallet?.currency ?? 'KES';

  const [merchantId, setMerchantId] = useState('');
  const [amount, setAmount] = useState('');

  const { data: transfers, isLoading: historyLoading } = useTransferHistory(walletsApi, walletId ?? '', {
    enabled: !!walletId,
  });

  const payMutation = usePayMerchant(walletsApi, {
    onSuccess: (transfer) => {
      toast.success(`Paid ${formatCurrency(transfer.amountMinor, transfer.currency)}`);
      setMerchantId('');
      setAmount('');
    },
    onError: (error) => toast.error(error.message || 'Payment failed'),
  });

  // Merchants this wallet has paid before, most recent first.
  const recentMerchants = useMemo<RecentMerchant[]>(() => {
    const byMerchant = new Map<string, RecentMerchant>();
    for (const t of transfers ?? []) {
      if (t.transferType !== 'WALLET_PAYMENT' || !t.toRef) continue;
      const existing = byMerchant.get(t.toRef);
      if (!existing || existing.lastPaid < t.createdAt) {
        byMerchant.set(t.toRef, { id: t.toRef, lastPaid: t.createdAt, lastAmountMinor: t.amountMinor });
      }
    }
    return [...byMerchant.values()].sort((a, b) => b.lastPaid.localeCompare(a.lastPaid)).slice(0, 5);
  }, [transfers]);

  const handlePay = () => {
    if (!walletId) return;
    const merchant = merchantId.trim();
    if (!merchant) {
      toast.error('Enter a merchant ID');
      return;
    }
    const amountValue = parseFloat(amount);
    if (isNaN(amountValue) || amountValue <= 0) {
      toast.error('Enter a valid amount');
      return;
    }
    const amountMinor = Math.round(amountValue * 100);
    if (wallet && amountMinor > wallet.balanceMinor) {
      toast.error('Insufficient balance');
      return;
    }
    payMutation.mutate({ walletId, merchantId: merchant, amountMinor });
  };

  if (walletLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="p-4">
        <Card>
          <CardContent className="p-6 text-center text-sm text-slate-600">
            You need a wallet before you can pay merchants.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pay a Merchant</h1>
        <p className="text-sm text-slate-600 mt-1">Pay straight from your wallet balance</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pay Merchant</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Merchant ID"
            placeholder="mer_..."
            value={merchantId}
            onChange={(e) => setMerchantId(e.target.value)}
            disabled={payMutation.isPending}
          />
          <Input
            label={`Amount (${currency})`}
            type="number"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={payMutation.isPending}
            min="0"
            step="0.01"
          />
          <div className="flex justify-between text-sm text-slate-600">
            <span>Wallet balance</span>
            <span className="font-medium text-slate-900">{formatCurrency(wallet.balanceMinor, currency)}</span>
          </div>
          <Button className="w-full" onClick={handlePay} disabled={payMutation.isPending}>
            {payMutation.isPending ? 'Paying...' : 'Pay'}
          </Button>
        </CardContent>
      </Card>

      <div>
        <h2 className="text-lg font-semibold mb-4">Recent Merchants</h2>
        {historyLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : recentMerchants.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-slate-500 text-sm">No recent merchants</p>
              <p className="text-xs text-slate-400 mt-1">Merchants you pay will appear here</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {recentMerchants.map((merchant) => (
              <button
                key={merchant.id}
                type="button"
                onClick={() => {
                  setMerchantId(merchant.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-600 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-mono text-sm font-medium">{merchant.id}</div>
                    <div className="text-xs text-slate-500">
                      Last paid {formatCurrency(merchant.lastAmountMinor, currency)}{' '}
                      {formatRelativeDate(merchant.lastPaid)}
                    </div>
                  </div>
                  <span className="text-sm font-medium text-brand-700">Pay again</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
