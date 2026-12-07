'use client';

import { Receipt } from 'lucide-react';
import type { Transfer } from '@fincore/types';
import { EmptyState, Skeleton, cn } from '@fincore/ui';
import { formatCurrency, formatDateTime } from '@fincore/utils';
import { describeTransfer } from '@/lib/transfers';

/** Wallet movements, newest first. */
export function ActivityList({
  transfers,
  walletId,
  loading,
  emptyHint = 'Top-ups, transfers and payments will appear here.',
}: {
  transfers?: Transfer[];
  walletId?: string;
  loading?: boolean;
  emptyHint?: string;
}) {
  if (loading) {
    return (
      <div className="space-y-3 p-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (!transfers || transfers.length === 0) {
    return <EmptyState icon={<Receipt />} title="No activity yet" description={emptyHint} />;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {transfers.map((t) => {
        const d = describeTransfer(t, walletId);
        const Icon = d.icon;
        return (
          <li key={t.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                d.incoming ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">{d.label}</p>
              <p className="truncate text-xs text-slate-500">
                {t.createdAt ? formatDateTime(t.createdAt) : ''}
                {d.counterparty ? ` · ${d.counterparty}` : ''}
              </p>
            </div>
            <p className={cn('text-sm font-semibold tabular-nums', d.incoming ? 'text-emerald-600' : 'text-slate-900')}>
              {d.incoming ? '+' : '−'}
              {formatCurrency(t.amountMinor, t.currency)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
