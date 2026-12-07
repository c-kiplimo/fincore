'use client';

import { useState, useMemo } from 'react';
import { Header } from '@/components/layout/Header';
import {
  Card,
  CardContent,
  Badge,
  Button,
  DataTable,
  SearchInput,
  Select,
  StatsCard,
  type ColumnDef,
  Skeleton,
} from '@fincore/ui';
import { useDisputes, useResolveDispute, useUploadEvidence } from '@fincore/api-client/hooks';
import { disputesApi } from '@/lib/api';
import { Dispute, DisputeStatus } from '@fincore/types';
import { formatCurrency } from '@fincore/utils';

export default function DisputesPage() {
  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [reasonFilter, setReasonFilter] = useState<string>('');

  // Fetch disputes
  const { data: disputes = [], isLoading, error } = useDisputes(disputesApi, {
    status: statusFilter || undefined,
  });

  // Mutations
  const resolveMutation = useResolveDispute(disputesApi);
  const uploadEvidenceMutation = useUploadEvidence(disputesApi);

  // Client-side search filtering
  const filteredDisputes = useMemo(() => {
    let filtered = disputes;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (dispute) =>
          dispute.id.toLowerCase().includes(query) ||
          dispute.paymentId.toLowerCase().includes(query) ||
          (dispute.merchantId ?? '').toLowerCase().includes(query)
      );
    }

    if (reasonFilter) {
      filtered = filtered.filter((dispute) => dispute.reason === reasonFilter);
    }

    return filtered;
  }, [disputes, searchQuery, reasonFilter]);

  // Calculate stats
  const stats = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const openCount = disputes.filter((d) => d.status === 'OPEN').length;
    const pendingCount = disputes.filter((d) => d.status === 'PENDING').length;
    const wonCount = disputes.filter(
      (d) => d.status === 'WON' && new Date(d.updatedAt || d.createdAt) >= thirtyDaysAgo
    ).length;
    const lostCount = disputes.filter(
      (d) => d.status === 'LOST' && new Date(d.updatedAt || d.createdAt) >= thirtyDaysAgo
    ).length;

    return { openCount, pendingCount, wonCount, lostCount };
  }, [disputes]);

  const getStatusVariant = (status: DisputeStatus): 'completed' | 'pending' | 'failed' => {
    switch (status) {
      case 'WON':
      case 'RESOLVED':
        return 'completed';
      case 'LOST':
      case 'CLOSED':
        return 'failed';
      default:
        return 'pending';
    }
  };

  const handleResolve = async (disputeId: string, outcome: 'WON' | 'LOST') => {
    const notes = prompt(`Enter resolution notes for ${outcome} outcome:`);
    if (notes === null) return;

    try {
      await resolveMutation.mutateAsync({
        disputeId,
        data: { outcome, notes: notes || undefined },
      });
    } catch (err) {
      console.error('Failed to resolve dispute:', err);
    }
  };

  const handleUploadEvidence = async (disputeId: string) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,application/pdf';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const description = prompt('Enter evidence description (optional):');
      if (description === null) return;

      try {
        await uploadEvidenceMutation.mutateAsync({
          disputeId,
          file,
          description: description || undefined,
        });
      } catch (err) {
        console.error('Failed to upload evidence:', err);
      }
    };
    input.click();
  };

  // Define table columns
  const columns: ColumnDef<Dispute>[] = [
    {
      id: 'id',
      accessorKey: 'id',
      header: 'Dispute ID',
      sortable: true,
      cell: (_value, dispute) => (
        <div>
          <div className="text-sm font-mono font-medium">{dispute.id}</div>
          <div className="text-xs text-slate-500">{dispute.paymentId}</div>
        </div>
      ),
    },
    {
      id: 'merchantId',
      accessorKey: 'merchantId',
      header: 'Merchant',
      cell: (_value, dispute) => (
        <div>
          <div className="text-sm font-mono">{dispute.merchantId ?? '—'}</div>
        </div>
      ),
    },
    {
      id: 'amountMinor',
      accessorKey: 'amountMinor',
      header: 'Amount',
      sortable: true,
      cell: (_value, dispute) => (
        <div className="text-sm font-medium">
          {formatCurrency(dispute.amountMinor, dispute.currency)}
        </div>
      ),
    },
    {
      id: 'reason',
      accessorKey: 'reason',
      header: 'Reason',
      cell: (_value, dispute) => (
        <div className="text-sm">{dispute.reason.replace(/_/g, ' ')}</div>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: 'Status',
      sortable: true,
      cell: (_value, dispute) => (
        <Badge variant={getStatusVariant(dispute.status)}>
          {dispute.status.replace(/_/g, ' ')}
        </Badge>
      ),
    },
    {
      id: 'createdAt',
      accessorKey: 'createdAt',
      header: 'Created',
      sortable: true,
      cell: (_value, dispute) => (
        <div className="text-sm text-slate-500">
          {new Date(dispute.createdAt).toLocaleDateString()}
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (_value, dispute) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              // TODO: Open dispute detail drawer
              console.log('View dispute:', dispute.id);
            }}
          >
            View
          </Button>
          {dispute.status === 'OPEN' && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleUploadEvidence(dispute.id)}
                disabled={uploadEvidenceMutation.isPending}
              >
                Evidence
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleResolve(dispute.id, 'WON')}
                disabled={resolveMutation.isPending}
              >
                Win
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleResolve(dispute.id, 'LOST')}
                disabled={resolveMutation.isPending}
              >
                Lose
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'OPEN', label: 'Open' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'WON', label: 'Won' },
    { value: 'LOST', label: 'Lost' },
    { value: 'RESOLVED', label: 'Resolved' },
    { value: 'CLOSED', label: 'Closed' },
  ];

  const reasonOptions = [
    { value: '', label: 'All Reasons' },
    { value: 'FRAUDULENT', label: 'Fraudulent' },
    { value: 'PRODUCT_NOT_RECEIVED', label: 'Product Not Received' },
    { value: 'DUPLICATE', label: 'Duplicate' },
    { value: 'NOT_AS_DESCRIBED', label: 'Not as Described' },
    { value: 'CREDIT_NOT_PROCESSED', label: 'Credit Not Processed' },
    { value: 'OTHER', label: 'Other' },
  ];

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <Header title="Dispute Management" />
        <div className="flex-1">
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-red-600 text-center">
                Failed to load disputes. Please try again.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Header title="Dispute Management" />

      <div className="flex-1 space-y-6">
        {/* Summary Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-16" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <StatsCard
              title="Open Disputes"
              value={stats.openCount}
            />
            <StatsCard
              title="Under Review"
              value={stats.pendingCount}
            />
            <StatsCard
              title="Won (30 days)"
              value={stats.wonCount}
            />
            <StatsCard
              title="Lost (30 days)"
              value={stats.lostCount}
            />
          </div>
        )}

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search by ID, payment, merchant..."
                className="lg:col-span-2"
              />

              <Select
                options={statusOptions}
                value={statusFilter}
                onChange={setStatusFilter}
                placeholder="All Statuses"
              />

              <Select
                options={reasonOptions}
                value={reasonFilter}
                onChange={setReasonFilter}
                placeholder="All Reasons"
              />
            </div>

            {(searchQuery || statusFilter || reasonFilter) && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-sm text-slate-600">Active filters:</span>
                {searchQuery && (
                  <Badge variant="pending" className="cursor-pointer" onClick={() => setSearchQuery('')}>
                    Search: {searchQuery} ×
                  </Badge>
                )}
                {statusFilter && (
                  <Badge variant="pending" className="cursor-pointer" onClick={() => setStatusFilter('')}>
                    Status: {statusFilter} ×
                  </Badge>
                )}
                {reasonFilter && (
                  <Badge variant="pending" className="cursor-pointer" onClick={() => setReasonFilter('')}>
                    Reason: {reasonFilter} ×
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('');
                    setReasonFilter('');
                  }}
                >
                  Clear all
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Disputes Table */}
        {isLoading ? (
          <Card>
            <CardContent className="p-6 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-12 flex-1" />
                </div>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <DataTable
                columns={columns}
                data={filteredDisputes}
                emptyMessage="No disputes found"
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
