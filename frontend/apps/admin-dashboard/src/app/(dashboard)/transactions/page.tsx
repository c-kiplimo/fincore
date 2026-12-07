'use client';

import { useState, useMemo } from 'react';
import { Header } from '@/components/layout/Header';
import {
  Card,
  CardContent,
  Badge,
  Button,
  DataTable,
  Pagination,
  SearchInput,
  Select,
  type ColumnDef,
  Skeleton,
} from '@fincore/ui';
import { usePayments, useCapturePayment, useRefundPayment, useTransactionUpdates, useWebSocketStatus } from '@fincore/api-client/hooks';
import { paymentsApi } from '@/lib/api';
import { PaymentIntent, PaymentStatus, PaymentMethod } from '@fincore/types';
import { formatCurrency, exportToCSV, exportToExcel, exportToPDF, formatCurrencyForExport, formatDateForExport, type ExportColumn } from '@fincore/utils';

export default function TransactionsPage() {
  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [methodFilter, setMethodFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Fetch payments with filters
  const { data, isLoading, error } = usePayments(paymentsApi, {
    page,
    pageSize,
    status: statusFilter || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  // Mutations
  const captureMutation = useCapturePayment(paymentsApi);
  const refundMutation = useRefundPayment(paymentsApi);

  // WebSocket real-time updates
  const { isConnected } = useWebSocketStatus();
  useTransactionUpdates((transaction) => {
    console.log('Transaction updated via WebSocket:', transaction.id);
    // The hook automatically invalidates queries
  });

  // Client-side search filtering (for merchant name/ID)
  const filteredData = useMemo(() => {
    if (!data?.data) return [];

    let filtered = data.data;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((payment) =>
        payment.id.toLowerCase().includes(query) ||
        payment.merchantId.toLowerCase().includes(query) ||
        payment.description?.toLowerCase().includes(query)
      );
    }

    if (methodFilter) {
      filtered = filtered.filter((payment) => payment.method === methodFilter);
    }

    return filtered;
  }, [data?.data, searchQuery, methodFilter]);

  const getStatusVariant = (status: PaymentStatus): 'completed' | 'pending' | 'failed' => {
    switch (status) {
      case PaymentStatus.CAPTURED:
        return 'completed';
      case PaymentStatus.AUTHORIZED:
        return 'pending';
      case PaymentStatus.REFUNDED:
      case PaymentStatus.PARTIALLY_REFUNDED:
        return 'completed';
      case PaymentStatus.CANCELED:
      case PaymentStatus.DECLINED:
      case PaymentStatus.DISPUTED:
      case PaymentStatus.CHARGED_BACK:
        return 'failed';
      default:
        return 'pending';
    }
  };

  const handleCapture = async (paymentId: string) => {
    try {
      await captureMutation.mutateAsync(paymentId);
    } catch (err) {
      console.error('Failed to capture payment:', err);
    }
  };

  const handleRefund = async (paymentId: string) => {
    try {
      await refundMutation.mutateAsync({ id: paymentId });
    } catch (err) {
      console.error('Failed to refund payment:', err);
    }
  };

  // Define table columns
  const columns: ColumnDef<PaymentIntent>[] = [
    {
      id: 'id',
      accessorKey: 'id',
      header: 'Transaction ID',
      sortable: true,
      cell: (_value, payment) => (
        <div className="text-sm font-mono font-medium">{payment.id}</div>
      ),
    },
    {
      id: 'merchantId',
      accessorKey: 'merchantId',
      header: 'Merchant',
      cell: (_value, payment) => (
        <div>
          <div className="text-sm font-medium">Merchant {payment.merchantId.slice(-6)}</div>
          <div className="text-xs text-slate-500">{payment.merchantId}</div>
        </div>
      ),
    },
    {
      id: 'amountMinor',
      accessorKey: 'amountMinor',
      header: 'Amount',
      sortable: true,
      cell: (_value, payment) => (
        <div className="text-sm font-medium">
          {formatCurrency(payment.amountMinor, payment.currency)}
        </div>
      ),
    },
    {
      id: 'method',
      accessorKey: 'method',
      header: 'Method',
      cell: (_value, payment) => (
        <div className="text-sm">
          {payment.method === PaymentMethod.CARD ? 'Card' : 'Mobile Money'}
        </div>
      ),
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: 'Status',
      sortable: true,
      cell: (_value, payment) => (
        <Badge variant={getStatusVariant(payment.status)}>
          {payment.status}
        </Badge>
      ),
    },
    {
      id: 'createdAt',
      accessorKey: 'createdAt',
      header: 'Date',
      sortable: true,
      cell: (_value, payment) => (
        <div className="text-sm text-slate-500">
          {new Date(payment.createdAt).toLocaleString()}
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      className: 'text-right',
      cell: (_value, payment) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              // TODO: Open detail drawer
              console.log('View payment:', payment.id);
            }}
          >
            View
          </Button>
          {payment.status === PaymentStatus.AUTHORIZED && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleCapture(payment.id)}
              disabled={captureMutation.isPending}
            >
              Capture
            </Button>
          )}
          {payment.status === PaymentStatus.CAPTURED && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleRefund(payment.id)}
              disabled={refundMutation.isPending}
            >
              Refund
            </Button>
          )}
        </div>
      ),
    },
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: PaymentStatus.AUTHORIZED, label: 'Authorized' },
    { value: PaymentStatus.CAPTURED, label: 'Captured' },
    { value: PaymentStatus.REFUNDED, label: 'Refunded' },
    { value: PaymentStatus.DISPUTED, label: 'Disputed' },
    { value: PaymentStatus.CANCELED, label: 'Canceled' },
    { value: PaymentStatus.DECLINED, label: 'Declined' },
  ];

  const methodOptions = [
    { value: '', label: 'All Methods' },
    { value: PaymentMethod.CARD, label: 'Card' },
    { value: PaymentMethod.MOBILE_MONEY, label: 'Mobile Money' },
  ];

  // Export functionality
  const handleExport = (format: 'csv' | 'excel' | 'pdf') => {
    const exportColumns: ExportColumn[] = [
      { key: 'id', header: 'Transaction ID' },
      { key: 'merchantId', header: 'Merchant ID' },
      {
        key: 'amountMinor',
        header: 'Amount',
        formatter: (value) => formatCurrencyForExport(value, 'KES'),
      },
      { key: 'method', header: 'Method' },
      { key: 'status', header: 'Status' },
      {
        key: 'createdAt',
        header: 'Date',
        formatter: formatDateForExport,
      },
    ];

    const exportData = {
      filename: `transactions-${new Date().toISOString().split('T')[0]}`,
      columns: exportColumns,
      data: filteredData,
    };

    switch (format) {
      case 'csv':
        exportToCSV(exportData);
        break;
      case 'excel':
        exportToExcel(exportData);
        break;
      case 'pdf':
        exportToPDF(exportData);
        break;
    }
  };

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <Header title="Platform Transactions" />
        <div className="flex-1">
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-red-600 text-center">
                Failed to load transactions. Please try again.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
        <h1 className="text-2xl font-semibold">Platform Transactions</h1>
        {isConnected && (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            <span>Live Updates Active</span>
          </div>
        )}
      </div>

      <div className="flex-1 space-y-6">
        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search by ID, merchant..."
                className="lg:col-span-2"
              />

              <Select
                options={statusOptions}
                value={statusFilter}
                onChange={setStatusFilter}
                placeholder="All Statuses"
              />

              <Select
                options={methodOptions}
                value={methodFilter}
                onChange={setMethodFilter}
                placeholder="All Methods"
              />

              <div className="flex gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="flex-1 h-10 rounded-lg border border-slate-300 px-3 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-600"
                  placeholder="Start date"
                />
              </div>
            </div>

            {(searchQuery || statusFilter || methodFilter || startDate) && (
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
                {methodFilter && (
                  <Badge variant="pending" className="cursor-pointer" onClick={() => setMethodFilter('')}>
                    Method: {methodFilter} ×
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('');
                    setMethodFilter('');
                    setStartDate('');
                    setEndDate('');
                  }}
                >
                  Clear all
                </Button>
              </div>
            )}

            <div className="mt-3 flex items-center gap-2 pt-3 border-t border-slate-200">
              <span className="text-sm text-slate-600">Export:</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('csv')}
                disabled={filteredData.length === 0}
              >
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('excel')}
                disabled={filteredData.length === 0}
              >
                Excel
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExport('pdf')}
                disabled={filteredData.length === 0}
              >
                PDF
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Transactions Table */}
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
                data={filteredData}
                emptyMessage="No transactions found"
              />
            </CardContent>
          </Card>
        )}

        {/* Pagination */}
        {data && data.meta && (
          <Pagination
            currentPage={page}
            totalPages={Math.ceil(data.meta.total / pageSize)}
            pageSize={pageSize}
            totalItems={data.meta.total}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            showPageSizeSelector
          />
        )}
      </div>
    </div>
  );
}
