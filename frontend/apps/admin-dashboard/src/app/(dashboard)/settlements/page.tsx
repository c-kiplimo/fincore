'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Landmark, PlayCircle } from 'lucide-react';
import type { SettlementBatch } from '@fincore/types';
import {
  Alert,
  Button,
  Card,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  NativeSelect,
  PageHeader,
  type ColumnDef,
} from '@fincore/ui';
import { useSettlements, useTriggerSettlement } from '@fincore/api-client/hooks';
import { formatCurrency, formatDate, formatDateTime } from '@fincore/utils';
import { adminApi } from '@/lib/api';

/** Legal entities the platform operates; each settles in its own currency. */
const ENTITIES = [
  { id: 'KE', label: 'Kenya', currency: 'KES' },
  { id: 'UG', label: 'Uganda', currency: 'UGX' },
  { id: 'TZ', label: 'Tanzania', currency: 'TZS' },
  { id: 'NG', label: 'Nigeria', currency: 'NGN' },
];

export default function SettlementsPage() {
  const [entityId, setEntityId] = useState('KE');
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const entity = ENTITIES.find((e) => e.id === entityId)!;

  const { data: batches = [], isLoading, error } = useSettlements(adminApi, { entityId });
  const run = useTriggerSettlement(adminApi, {
    onSuccess: (r) => {
      toast.success(
        r.lines > 0 ? `Settled ${r.lines} payments · net ${formatCurrency(r.netMinor, r.currency)}` : 'Nothing to settle for that day'
      );
      setOpen(false);
    },
    onError: (e) => toast.error(e.message || 'Settlement failed'),
  });

  const columns: ColumnDef<SettlementBatch>[] = [
    { id: 'batchId', accessorKey: 'batchId', header: 'Batch', cell: (v) => <span className="font-mono text-xs">{v}</span> },
    { id: 'settledOn', accessorKey: 'settledOn', header: 'Settlement day', sortable: true, cell: (v) => formatDate(v) },
    { id: 'lineCount', accessorKey: 'lineCount', header: 'Payments', sortable: true },
    {
      id: 'grossMinor',
      accessorKey: 'grossMinor',
      header: 'Gross',
      sortable: true,
      cell: (_v, b) => <span className="tabular-nums">{formatCurrency(b.grossMinor, b.currency)}</span>,
    },
    {
      id: 'feesMinor',
      accessorKey: 'feesMinor',
      header: 'Network fees',
      cell: (_v, b) => <span className="tabular-nums text-slate-500">{formatCurrency(b.feesMinor, b.currency)}</span>,
    },
    {
      id: 'netMinor',
      accessorKey: 'netMinor',
      header: 'Net received',
      sortable: true,
      cell: (_v, b) => <span className="font-medium tabular-nums">{formatCurrency(b.netMinor, b.currency)}</span>,
    },
    {
      id: 'ledgerTxnId',
      accessorKey: 'ledgerTxnId',
      header: 'Ledger entry',
      cell: (v) => (v ? <span className="font-mono text-xs text-slate-500">{v}</span> : <span className="text-slate-400">—</span>),
    },
    { id: 'createdAt', accessorKey: 'createdAt', header: 'Run at', cell: (v) => <span className="text-slate-500">{formatDateTime(v)}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Network settlements"
        description="Card-network payouts reconciled into the ledger, per legal entity and currency."
        actions={
          <>
            <div className="w-44">
              <NativeSelect aria-label="Legal entity" value={entityId} onChange={(e) => setEntityId(e.target.value)}>
                {ENTITIES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label} ({e.currency})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button onClick={() => setOpen(true)}>
              <PlayCircle aria-hidden="true" />
              Run settlement
            </Button>
          </>
        }
      />

      {error ? (
        <Alert variant="error" title="Settlements could not be loaded">Try again in a moment.</Alert>
      ) : (
        <Card>
          {!isLoading && batches.length === 0 ? (
            <EmptyState
              icon={<Landmark />}
              title={`No settlements for ${entity.label} yet`}
              description="Run a settlement to book the network's payout for a day into the ledger."
            />
          ) : (
            <DataTable columns={columns} data={batches} loading={isLoading} getRowId={(b) => b.batchId} />
          )}
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              run.mutate({ entityId, currency: entity.currency, date });
            }}
          >
            <DialogHeader>
              <DialogTitle>Run settlement · {entity.label}</DialogTitle>
              <DialogDescription>
                Fetches the network&apos;s {entity.currency} settlement file for the day and posts it to the ledger.
              </DialogDescription>
            </DialogHeader>
            <Input label="Settlement day" type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={run.isPending} disabled={!date}>
                Run settlement
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
