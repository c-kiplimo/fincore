'use client';

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { Header } from '@/components/layout/Header';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatsCard,
  Select,
  Skeleton,
} from '@fincore/ui';
import { usePayments } from '@fincore/api-client/hooks';
import { paymentsApi } from '@/lib/api';
import { PaymentStatus, PaymentMethod } from '@fincore/types';
import { formatCurrency } from '@fincore/utils';

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState('30');

  // Calculate date range
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(timeRange));

  // Fetch payment data
  const { data: session } = useSession();
  const merchantId = session?.user?.merchantId;

  const { data, isLoading } = usePayments(paymentsApi, {
    merchantId,
    startDate: startDate.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
    pageSize: 1000, // Get all transactions for analytics
  }, { enabled: !!merchantId });

  const payments = data?.data || [];

  // Calculate analytics metrics
  const analytics = {
    totalRevenue: payments
      .filter((p) => p.status === PaymentStatus.CAPTURED)
      .reduce((sum, p) => sum + p.amountMinor, 0),

    totalTransactions: payments.length,

    successfulTransactions: payments.filter(
      (p) => p.status === PaymentStatus.CAPTURED
    ).length,

    failedTransactions: payments.filter(
      (p) => p.status === PaymentStatus.DECLINED || p.status === PaymentStatus.CANCELED
    ).length,

    averageTransactionValue:
      payments.length > 0
        ? payments.reduce((sum, p) => sum + p.amountMinor, 0) / payments.length
        : 0,

    cardPayments: payments.filter((p) => p.method === PaymentMethod.CARD).length,

    mobileMoneyPayments: payments.filter(
      (p) => p.method === PaymentMethod.MOBILE_MONEY
    ).length,

    cardSuccessRate:
      payments.filter((p) => p.method === PaymentMethod.CARD).length > 0
        ? (payments.filter(
            (p) =>
              p.method === PaymentMethod.CARD && p.status === PaymentStatus.CAPTURED
          ).length /
            payments.filter((p) => p.method === PaymentMethod.CARD).length) *
          100
        : 0,

    mobileMoneySuccessRate:
      payments.filter((p) => p.method === PaymentMethod.MOBILE_MONEY).length > 0
        ? (payments.filter(
            (p) =>
              p.method === PaymentMethod.MOBILE_MONEY &&
              p.status === PaymentStatus.CAPTURED
          ).length /
            payments.filter((p) => p.method === PaymentMethod.MOBILE_MONEY)
              .length) *
          100
        : 0,

    refunds: payments.filter(
      (p) => p.status === PaymentStatus.REFUNDED || p.status === PaymentStatus.PARTIALLY_REFUNDED
    ).length,

    disputes: payments.filter((p) => p.status === PaymentStatus.DISPUTED).length,
  };

  // Calculate revenue by day
  const revenueByDay: { [key: string]: number } = {};
  payments
    .filter((p) => p.status === PaymentStatus.CAPTURED)
    .forEach((payment) => {
      const date = new Date(payment.createdAt).toISOString().split('T')[0];
      revenueByDay[date] = (revenueByDay[date] || 0) + payment.amountMinor;
    });

  // Calculate revenue by hour (peak times)
  const revenueByHour: { [key: number]: number } = {};
  payments
    .filter((p) => p.status === PaymentStatus.CAPTURED)
    .forEach((payment) => {
      const hour = new Date(payment.createdAt).getHours();
      revenueByHour[hour] = (revenueByHour[hour] || 0) + payment.amountMinor;
    });

  const peakHour = Object.entries(revenueByHour).sort((a, b) => b[1] - a[1])[0];

  const timeRangeOptions = [
    { value: '7', label: 'Last 7 days' },
    { value: '30', label: 'Last 30 days' },
    { value: '90', label: 'Last 90 days' },
    { value: '365', label: 'Last year' },
  ];

  const successRate =
    analytics.totalTransactions > 0
      ? (analytics.successfulTransactions / analytics.totalTransactions) * 100
      : 0;

  return (
    <div className="flex flex-col gap-6">
      <Header title="Analytics & Insights" />

      <div className="flex-1 space-y-6">
        {/* Time Range Selector */}
        <div className="flex justify-end">
          <div className="w-48">
            <Select
              options={timeRangeOptions}
              value={timeRange}
              onChange={setTimeRange}
            />
          </div>
        </div>

        {/* Key Metrics */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-16" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total Revenue"
              value={formatCurrency(analytics.totalRevenue, 'KES')}
            />
            <StatsCard
              title="Total Transactions"
              value={analytics.totalTransactions.toLocaleString()}
            />
            <StatsCard
              title="Success Rate"
              value={`${successRate.toFixed(1)}%`}
            />
            <StatsCard
              title="Avg Transaction"
              value={formatCurrency(analytics.averageTransactionValue, 'KES')}
            />
          </div>
        )}

        {/* Revenue Trends */}
        <Card>
          <CardHeader>
            <CardTitle>Revenue Trends</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-64" />
            ) : (
              <div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
                  <div>
                    <p className="text-sm text-slate-600">Peak Revenue Day</p>
                    <p className="text-lg font-semibold mt-1">
                      {Object.entries(revenueByDay).sort((a, b) => b[1] - a[1])[0]?.[0]
                        ? new Date(
                            Object.entries(revenueByDay).sort((a, b) => b[1] - a[1])[0][0]
                          ).toLocaleDateString()
                        : 'N/A'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Peak Revenue Amount</p>
                    <p className="text-lg font-semibold mt-1">
                      {formatCurrency(
                        Object.entries(revenueByDay).sort((a, b) => b[1] - a[1])[0]?.[1] ||
                          0,
                        'KES'
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-600">Daily Average</p>
                    <p className="text-lg font-semibold mt-1">
                      {formatCurrency(
                        analytics.totalRevenue /
                          Math.max(Object.keys(revenueByDay).length, 1),
                        'KES'
                      )}
                    </p>
                  </div>
                </div>

                <div className="text-sm text-slate-500">
                  Chart visualization would appear here (integrate Chart.js or Recharts for
                  full implementation)
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment Methods Performance */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Payment Method Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-48" />
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-medium">Card Payments</span>
                      <span className="text-sm text-slate-600">
                        {analytics.cardPayments} (
                        {(
                          (analytics.cardPayments / analytics.totalTransactions) *
                          100
                        ).toFixed(1)}
                        %)
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className="bg-brand-600 h-2 rounded-full"
                        style={{
                          width: `${
                            (analytics.cardPayments / analytics.totalTransactions) * 100
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-medium">Mobile Money</span>
                      <span className="text-sm text-slate-600">
                        {analytics.mobileMoneyPayments} (
                        {(
                          (analytics.mobileMoneyPayments / analytics.totalTransactions) *
                          100
                        ).toFixed(1)}
                        %)
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full"
                        style={{
                          width: `${
                            (analytics.mobileMoneyPayments / analytics.totalTransactions) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Success Rate by Method</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-48" />
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-medium">Card Success Rate</span>
                      <span className="text-sm font-semibold">
                        {analytics.cardSuccessRate.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          analytics.cardSuccessRate > 90
                            ? 'bg-green-600'
                            : analytics.cardSuccessRate > 75
                            ? 'bg-yellow-600'
                            : 'bg-red-600'
                        }`}
                        style={{ width: `${analytics.cardSuccessRate}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-medium">
                        Mobile Money Success Rate
                      </span>
                      <span className="text-sm font-semibold">
                        {analytics.mobileMoneySuccessRate.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${
                          analytics.mobileMoneySuccessRate > 90
                            ? 'bg-green-600'
                            : analytics.mobileMoneySuccessRate > 75
                            ? 'bg-yellow-600'
                            : 'bg-red-600'
                        }`}
                        style={{ width: `${analytics.mobileMoneySuccessRate}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Peak Transaction Times */}
        <Card>
          <CardHeader>
            <CardTitle>Transaction Insights</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-32" />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <p className="text-sm text-slate-600">Peak Hour</p>
                  <p className="text-lg font-semibold mt-1">
                    {peakHour ? `${peakHour[0]}:00` : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Failed Transactions</p>
                  <p className="text-lg font-semibold mt-1 text-red-600">
                    {analytics.failedTransactions}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Refunds</p>
                  <p className="text-lg font-semibold mt-1 text-yellow-600">
                    {analytics.refunds}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600">Disputes</p>
                  <p className="text-lg font-semibold mt-1 text-red-600">
                    {analytics.disputes}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
