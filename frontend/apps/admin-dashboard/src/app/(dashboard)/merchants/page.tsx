'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Ban, CheckCircle2, Search, Store } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  NativeSelect,
  PageHeader,
  StatsCard,
  type ColumnDef,
} from '@fincore/ui';
import { useActivateMerchant, useAdminMerchants, useSuspendMerchant } from '@fincore/api-client/hooks';
import type { MerchantListItem } from '@fincore/types';
import { formatCurrency, formatDate } from '@fincore/utils';
import { adminApi } from '@/lib/api';

const STATUS_VARIANT = { ACTIVE: 'completed', SUSPENDED: 'failed', INACTIVE: 'canceled' } as const;

export default function MerchantsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [suspending, setSuspending] = useState<MerchantListItem | null>(null);
  const [reason, setReason] = useState('');

  const { data: merchants = [], isLoading, error } = useAdminMerchants(adminApi, { status: status || undefined });
  const suspend = useSuspendMerchant(adminApi, {
    onSuccess: () => {
      toast.success('Merchant suspended. New payments are blocked.');
      setSuspending(null);
      setReason('');
    },
    onError: (e) => toast.error(e.message || 'Could not suspend the merchant'),
  });
  const activate = useActivateMerchant(adminApi, {
    onSuccess: () => toast.success('Merchant reactivated'),
    onError: (e) => toast.error(e.message || 'Could not reactivate the merchant'),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? merchants.filter((m) => [m.name, m.id, m.country].some((v) => v?.toLowerCase().includes(q)))
      : merchants;
  }, [merchants, search]);

  const active = merchants.filter((m) => m.status === 'ACTIVE').length;
  const suspended = merchants.filter((m) => m.status === 'SUSPENDED').length;

  const columns: ColumnDef<MerchantListItem>[] = [
    {
      id: 'name',
      accessorKey: 'name',
      header: 'Merchant',
      sortable: true,
      cell: (_v, m) => (
        <div className="min-w-0">
          <p className="font-medium text-slate-900">{m.name}</p>
          <p className="font-mono text-xs text-slate-500">{m.id}</p>
        </div>
      ),
    },
    { id: 'country', accessorKey: 'country', header: 'Country', sortable: true },
    {
      id: 'totalRevenue',
      accessorKey: 'totalRevenue',
      header: 'Captured volume',
      sortable: true,
      cell: (_v, m) => <span className="font-medium tabular-nums">{formatCurrency(m.totalRevenue, m.settlementCurrency)}</span>,
    },
    {
      id: 'transactionCount',
      accessorKey: 'transactionCount',
      header: 'Payments',
      sortable: true,
      cell: (_v, m) => <span className="tabular-nums">{m.transactionCount.toLocaleString()}</span>,
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: 'Status',
      sortable: true,
      cell: (_v, m) => (
        <Badge variant={STATUS_VARIANT[m.status]} dot>
          {m.status.charAt(0) + m.status.slice(1).toLowerCase()}
        </Badge>
      ),
    },
    {
      id: 'createdAt',
      accessorKey: 'createdAt',
      header: 'Onboarded',
      sortable: true,
      cell: (_v, m) => <span className="text-slate-500">{formatDate(m.createdAt)}</span>,
    },
    {
      id: 'actions',
      header: '',
      className: 'text-right',
      cell: (_v, m) =>
        m.status === 'SUSPENDED' ? (
          <Button size="sm" variant="outline" loading={activate.isPending && activate.variables === m.id} onClick={() => activate.mutate(m.id)}>
            <CheckCircle2 aria-hidden="true" />
            Reactivate
          </Button>
        ) : (
          <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setSuspending(m)}>
            <Ban aria-hidden="true" />
            Suspend
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Merchants" description="Every business on the platform, with captured volume and status." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatsCard title="Merchants" value={merchants.length} icon={<Store />} loading={isLoading} />
        <StatsCard title="Active" value={active} subtitle="Can take payments" loading={isLoading} />
        <StatsCard title="Suspended" value={suspended} subtitle="Payments blocked" loading={isLoading} />
      </div>

      {error ? (
        <Alert variant="error" title="Merchants could not be loaded">Try again in a moment.</Alert>
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row">
            <div className="flex-1">
              <Input
                aria-label="Search merchants"
                placeholder="Search by name, ID or country"
                leading={<Search />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="sm:w-48">
              <NativeSelect aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </NativeSelect>
            </div>
          </div>
          <DataTable columns={columns} data={filtered} loading={isLoading} emptyMessage="No merchants match these filters" />
        </Card>
      )}

      <Dialog open={!!suspending} onOpenChange={(open) => !open && setSuspending(null)}>
        <DialogContent className="sm:max-w-md">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (suspending && reason.trim()) suspend.mutate({ merchantId: suspending.id, reason: reason.trim() });
            }}
          >
            <DialogHeader>
              <DialogTitle>Suspend {suspending?.name}?</DialogTitle>
              <DialogDescription>
                New payments will be declined until the merchant is reactivated. Existing balances and payouts are unaffected.
              </DialogDescription>
            </DialogHeader>
            <Input label="Reason" placeholder="Recorded in the audit log" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSuspending(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={suspend.isPending} disabled={!reason.trim()}>
                Suspend merchant
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
