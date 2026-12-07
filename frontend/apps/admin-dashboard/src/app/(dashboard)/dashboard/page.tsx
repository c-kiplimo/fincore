'use client';

import Link from 'next/link';
import { Activity, ArrowRight, Banknote, CreditCard, Percent, ShieldAlert, Store } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader, Skeleton, StatsCard } from '@fincore/ui';
import { usePlatformMetrics } from '@fincore/api-client/hooks';
import { formatCurrency } from '@fincore/utils';
import { adminApi } from '@/lib/api';

function compact(minor: number, currency: string) {
  return new Intl.NumberFormat('en', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(minor / 100);
}

export default function DashboardPage() {
  const { data: metrics, isLoading, error } = usePlatformMetrics(adminApi);
  const currency = metrics?.currency ?? 'KES';
  const chart = (metrics?.chartData ?? []).map((p) => ({
    date: new Date(p.date).toLocaleDateString('en', { month: 'short', day: 'numeric' }),
    value: p.value,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Platform overview" description="Last 30 days across all merchants." />

      {error && <Alert variant="error" title="Metrics could not be loaded">Some services may be unavailable. Check System health.</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Captured volume"
          value={metrics ? formatCurrency(metrics.totalRevenueMinor, currency) : '—'}
          subtitle={metrics?.platformFeesMinor !== undefined ? `${formatCurrency(metrics.platformFeesMinor, currency)} in fees` : undefined}
          icon={<Banknote />}
          loading={isLoading}
        />
        <StatsCard
          title="Payments"
          value={metrics ? metrics.totalTransactions.toLocaleString() : '—'}
          subtitle={metrics?.averageTransactionValue ? `Avg ${formatCurrency(metrics.averageTransactionValue, currency)}` : undefined}
          icon={<CreditCard />}
          loading={isLoading}
        />
        <StatsCard
          title="Approval rate"
          value={metrics ? `${metrics.successRate.toFixed(1)}%` : '—'}
          subtitle="Collected vs. declined"
          icon={<Percent />}
          loading={isLoading}
        />
        <StatsCard
          title="Active merchants"
          value={metrics ? metrics.activeMerchants.toLocaleString() : '—'}
          subtitle={metrics ? `of ${metrics.totalMerchants.toLocaleString()} onboarded` : undefined}
          icon={<Store />}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Daily captured volume</CardTitle>
            <CardDescription>{currency}, by day the payment was created</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="volume" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#059669" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} minTickGap={24} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={64}
                      tick={{ fill: '#64748B', fontSize: 12 }}
                      tickFormatter={(v: number) => compact(v, currency)}
                    />
                    <Tooltip
                      cursor={{ stroke: '#94A3B8', strokeDasharray: 4 }}
                      contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                      formatter={(v: number) => [formatCurrency(v, currency), 'Captured']}
                    />
                    <Area type="monotone" dataKey="value" stroke="#059669" strokeWidth={2} fill="url(#volume)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Operations</CardTitle>
            <CardDescription>Figures that need attention</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {[
              {
                label: 'Paid out to merchants and customers',
                value: metrics ? formatCurrency(metrics.totalPayoutsMinor, currency) : '—',
                icon: Banknote,
                href: '/settlements',
              },
              { label: 'Disputes opened', value: metrics ? metrics.totalDisputes.toLocaleString() : '—', icon: ShieldAlert, href: '/disputes' },
              { label: 'Service health', value: 'View', icon: Activity, href: '/system' },
            ].map((row) => (
              <Link
                key={row.label}
                href={row.href}
                className="group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <row.icon className="size-4" aria-hidden="true" />
                </span>
                <span className="flex-1 text-sm text-slate-600">{row.label}</span>
                <span className="text-sm font-semibold tabular-nums text-slate-900">{isLoading ? '…' : row.value}</span>
                <ArrowRight className="size-4 text-slate-300 transition-colors group-hover:text-slate-500" aria-hidden="true" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
