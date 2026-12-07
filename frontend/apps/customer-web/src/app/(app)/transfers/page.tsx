'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle, Button, Input, NativeSelect, Skeleton } from '@fincore/ui';
import { useTransferHistory, useTransfer, useWithdraw } from '@fincore/api-client/hooks';
import { formatCurrency } from '@fincore/utils';
import { walletsApi } from '@/lib/api';
import { useCurrentWallet } from '@/lib/useCurrentWallet';
import { ActivityList } from '@/components/wallet/ActivityList';

type DestinationType = 'BANK' | 'MOBILE_MONEY';

function toMinor(value: string): number | null {
  const amount = parseFloat(value);
  if (isNaN(amount) || amount <= 0) return null;
  return Math.round(amount * 100);
}

export default function TransfersPage() {
  const { wallet, walletId, isLoading: walletLoading } = useCurrentWallet();
  const currency = wallet?.currency ?? 'KES';

  const [recipientId, setRecipientId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');

  const [destinationType, setDestinationType] = useState<DestinationType>('MOBILE_MONEY');
  const [destinationAccount, setDestinationAccount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');

  const { data: transfers, isLoading: transfersLoading } = useTransferHistory(walletsApi, walletId ?? '', {
    enabled: !!walletId,
  });

  const transferMutation = useTransfer(walletsApi, {
    onSuccess: () => {
      toast.success('Transfer completed');
      setRecipientId('');
      setTransferAmount('');
    },
    onError: (error) => toast.error(error.message || 'Transfer failed'),
  });

  const withdrawMutation = useWithdraw(walletsApi, {
    onSuccess: (payout) => {
      toast.success(`Withdrawal started (${payout.status.toLowerCase()})`);
      setDestinationAccount('');
      setWithdrawAmount('');
    },
    onError: (error) => toast.error(error.message || 'Withdrawal failed'),
  });

  const handleTransfer = () => {
    if (!walletId) return;
    const toWalletId = recipientId.trim();
    if (!toWalletId) {
      toast.error('Enter the recipient wallet ID');
      return;
    }
    if (toWalletId === walletId) {
      toast.error('You cannot send money to your own wallet');
      return;
    }
    const amountMinor = toMinor(transferAmount);
    if (amountMinor === null) {
      toast.error('Enter a valid amount');
      return;
    }
    if (wallet && amountMinor > wallet.balanceMinor) {
      toast.error('Insufficient balance');
      return;
    }
    transferMutation.mutate({ fromWalletId: walletId, toWalletId, amountMinor });
  };

  const handleWithdraw = () => {
    if (!walletId) return;
    const account = destinationAccount.trim();
    if (!account) {
      toast.error(destinationType === 'BANK' ? 'Enter the bank account number' : 'Enter the phone number');
      return;
    }
    const amountMinor = toMinor(withdrawAmount);
    if (amountMinor === null) {
      toast.error('Enter a valid amount');
      return;
    }
    if (wallet && amountMinor > wallet.balanceMinor) {
      toast.error('Insufficient balance');
      return;
    }
    withdrawMutation.mutate({
      walletId,
      data: { amountMinor, destinationType, destinationAccount: account },
    });
  };

  if (walletLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="p-4">
        <Card>
          <CardContent className="p-6 text-center text-sm text-slate-600">
            You need a wallet before you can send or withdraw money.
          </CardContent>
        </Card>
      </div>
    );
  }

  
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Move money</h1>
        <p className="text-sm text-slate-600 mt-1">
          Send to another wallet or withdraw to a bank or mobile-money account
        </p>
      </div>

      <Card>
        <CardContent className="p-4 flex items-center justify-between">
          <span className="text-sm text-slate-600">Available balance</span>
          <span className="text-lg font-semibold">{formatCurrency(wallet.balanceMinor, currency)}</span>
        </CardContent>
      </Card>

      {/* Send money */}
      <Card>
        <CardHeader>
          <CardTitle>Send to Wallet</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Recipient wallet ID"
            placeholder="wal_..."
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            disabled={transferMutation.isPending}
          />
          <Input
            label={`Amount (${currency})`}
            type="number"
            placeholder="0.00"
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            disabled={transferMutation.isPending}
            min="0"
            step="0.01"
          />
          <Button className="w-full" onClick={handleTransfer} disabled={transferMutation.isPending}>
            {transferMutation.isPending ? 'Sending...' : 'Send Money'}
          </Button>
        </CardContent>
      </Card>

      {/* Withdraw */}
      <Card>
        <CardHeader>
          <CardTitle>Withdraw</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <NativeSelect
              label="Withdraw to"
              value={destinationType}
              onChange={(e) => setDestinationType(e.target.value as DestinationType)}
              disabled={withdrawMutation.isPending}
            >
              <option value="MOBILE_MONEY">Mobile money</option>
              <option value="BANK">Bank account</option>
            </NativeSelect>
          </div>
          <Input
            label={destinationType === 'BANK' ? 'Bank account number' : 'Phone number'}
            placeholder={destinationType === 'BANK' ? '0123456789' : '+254712345678'}
            value={destinationAccount}
            onChange={(e) => setDestinationAccount(e.target.value)}
            disabled={withdrawMutation.isPending}
          />
          <Input
            label={`Amount (${currency})`}
            type="number"
            placeholder="0.00"
            value={withdrawAmount}
            onChange={(e) => setWithdrawAmount(e.target.value)}
            disabled={withdrawMutation.isPending}
            min="0"
            step="0.01"
          />
          <p className="text-xs text-slate-500">
            The amount is held from your balance straight away and released if the transfer fails.
          </p>
          <Button className="w-full" onClick={handleWithdraw} disabled={withdrawMutation.isPending}>
            {withdrawMutation.isPending ? 'Processing...' : 'Withdraw'}
          </Button>
        </CardContent>
      </Card>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle>All activity</CardTitle>
        </CardHeader>
        <ActivityList transfers={transfers} walletId={walletId} loading={transfersLoading} />
      </Card>
    </div>
  );
}
