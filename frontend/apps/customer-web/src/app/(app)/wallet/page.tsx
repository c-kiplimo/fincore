'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowDownLeft, ArrowUpRight, Copy, QrCode, Wallet as WalletIcon } from 'lucide-react';
import { Alert, Button, Card, Input, NativeSelect, Skeleton } from '@fincore/ui';
import { useTopUp, useTransfer, useTransferHistory } from '@fincore/api-client/hooks';
import { formatCurrency } from '@fincore/utils';
import { walletsApi } from '@/lib/api';
import { useCurrentWallet } from '@/lib/useCurrentWallet';
import { Modal } from '@/components/ui/Modal';
import { ActivityList } from '@/components/wallet/ActivityList';

function toMinor(value: string): number | null {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null;
}

export default function WalletPage() {
  const { wallet, walletId, wallets, isLoading, error } = useCurrentWallet();

  const [dialog, setDialog] = useState<'topup' | 'send' | 'receive' | null>(null);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpMethod, setTopUpMethod] = useState('MOBILE_MONEY');
  const [recipient, setRecipient] = useState('');
  const [sendAmount, setSendAmount] = useState('');

  const { data: transfers, isLoading: historyLoading } = useTransferHistory(walletsApi, walletId ?? '', {
    enabled: !!walletId,
  });

  const close = () => setDialog(null);

  const topUp = useTopUp(walletsApi, {
    onSuccess: (t) => {
      toast.success(`Added ${formatCurrency(t.amountMinor, t.currency)} to your wallet`);
      setTopUpAmount('');
      close();
    },
    onError: (e) => toast.error(e.message || 'Top-up failed'),
  });

  const send = useTransfer(walletsApi, {
    onSuccess: (t) => {
      toast.success(`Sent ${formatCurrency(t.amountMinor, t.currency)}`);
      setRecipient('');
      setSendAmount('');
      close();
    },
    onError: (e) => toast.error(e.message || 'Transfer failed'),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !wallet) {
    return (
      <div className="p-4 sm:p-6">
        <Alert variant={error ? 'error' : 'info'} title={error ? 'We could not load your wallet' : 'No wallet yet'}>
          {error ? 'Check your connection and try again.' : 'Your wallet will appear here once it has been opened.'}
        </Alert>
      </div>
    );
  }

  const currency = wallet.currency;
  const sendMinor = toMinor(sendAmount);
  const insufficient = sendMinor !== null && sendMinor > wallet.balanceMinor;

  const actions = [
    { key: 'topup' as const, label: 'Add money', icon: ArrowDownLeft },
    { key: 'send' as const, label: 'Send', icon: ArrowUpRight },
    { key: 'receive' as const, label: 'Receive', icon: QrCode },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Balance */}
      <section className="relative overflow-hidden rounded-2xl bg-slate-950 p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <WalletIcon className="size-4" aria-hidden="true" />
            {wallet.kind === 'MAIN' ? 'Main wallet' : 'Savings wallet'} · {currency}
          </div>
          <p className="mt-3 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
            {formatCurrency(wallet.balanceMinor, currency)}
          </p>
          <p className="mt-1 text-sm text-slate-400">Available balance</p>
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm">
            <span className="truncate font-mono text-slate-300">{wallet.id}</span>
            {wallets.length > 1 && <span className="shrink-0 text-slate-400">{wallets.length} wallets</span>}
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <div className="grid grid-cols-3 gap-3">
        {actions.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={() => setDialog(a.key)}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-4 text-sm font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-brand-600/40 hover:bg-brand-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <a.icon className="size-5" aria-hidden="true" />
            </span>
            {a.label}
          </button>
        ))}
      </div>

      {/* Activity */}
      <Card>
        <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
          <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
          <Link href="/transfers" className="text-sm font-medium text-brand-700 hover:underline">
            View all
          </Link>
        </div>
        <div className="mt-2">
          <ActivityList transfers={transfers?.slice(0, 6)} walletId={walletId} loading={historyLoading} />
        </div>
      </Card>

      {/* Add money */}
      <Modal isOpen={dialog === 'topup'} onClose={close} title="Add money" description="Fund your wallet from mobile money, a card or a bank transfer.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const amountMinor = toMinor(topUpAmount);
            if (amountMinor === null) return toast.error('Enter an amount greater than zero');
            topUp.mutate({ walletId: wallet.id, data: { amountMinor, method: topUpMethod } });
          }}
        >
          <Input
            label="Amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            leading={currency}
            className="pl-12"
            value={topUpAmount}
            onChange={(e) => setTopUpAmount(e.target.value)}
            autoFocus
          />
          <NativeSelect label="Pay with" value={topUpMethod} onChange={(e) => setTopUpMethod(e.target.value)}>
            <option value="MOBILE_MONEY">Mobile money</option>
            <option value="CARD">Debit or credit card</option>
            <option value="BANK">Bank transfer</option>
          </NativeSelect>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={topUp.isPending} disabled={!toMinor(topUpAmount)}>
              Add money
            </Button>
          </div>
        </form>
      </Modal>

      {/* Send */}
      <Modal isOpen={dialog === 'send'} onClose={close} title="Send money" description="Transfers between wallets are instant.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const to = recipient.trim();
            if (!to) return toast.error('Enter the recipient wallet ID');
            if (to === wallet.id) return toast.error('You cannot send money to the same wallet');
            if (sendMinor === null) return toast.error('Enter an amount greater than zero');
            send.mutate({ fromWalletId: wallet.id, toWalletId: to, amountMinor: sendMinor });
          }}
        >
          <Input
            label="Recipient wallet ID"
            placeholder="wal_…"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            autoFocus
          />
          <Input
            label="Amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            leading={currency}
            className="pl-12"
            value={sendAmount}
            onChange={(e) => setSendAmount(e.target.value)}
            error={insufficient ? 'This is more than your available balance' : undefined}
            hint={`Available: ${formatCurrency(wallet.balanceMinor, currency)}`}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={send.isPending} disabled={!recipient.trim() || !sendMinor || insufficient}>
              Send money
            </Button>
          </div>
        </form>
      </Modal>

      {/* Receive */}
      <Modal isOpen={dialog === 'receive'} onClose={close} title="Receive money" description="Share your wallet ID with the sender.">
        <div className="space-y-4">
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Your wallet ID</p>
            <p className="mt-1 break-all font-mono text-sm font-medium text-slate-900">{wallet.id}</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>
              Close
            </Button>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(wallet.id);
                  toast.success('Wallet ID copied');
                } catch {
                  toast.error('Copy failed. Select the ID and copy it manually.');
                }
              }}
            >
              <Copy aria-hidden="true" />
              Copy ID
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
