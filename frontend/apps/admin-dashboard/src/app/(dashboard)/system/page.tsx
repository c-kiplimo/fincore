'use client';

import { RefreshCw, Server } from 'lucide-react';
import { Alert, Badge, Button, Card, PageHeader, Skeleton, cn } from '@fincore/ui';
import { useSystemHealth } from '@fincore/api-client/hooks';
import { adminApi } from '@/lib/api';

const OVERALL = {
  HEALTHY: { variant: 'success', title: 'All systems operational', text: 'Every service is responding.' },
  DEGRADED: { variant: 'warning', title: 'Degraded', text: 'Some services are not responding. Payments that depend on them may fail.' },
  DOWN: { variant: 'error', title: 'Platform down', text: 'No service is responding.' },
} as const;

export default function SystemHealthPage() {
  const { data: health, isLoading, error, refetch, isFetching, dataUpdatedAt } = useSystemHealth(adminApi, {
    refetchInterval: 30_000,
  });
  const overall = health ? OVERALL[health.overallStatus] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="System health"
        description={dataUpdatedAt ? `Checked ${new Date(dataUpdatedAt).toLocaleTimeString()} · refreshes every 30 seconds` : 'Live status of every backend service'}
        actions={
          <Button variant="outline" onClick={() => refetch()} loading={isFetching}>
            {!isFetching && <RefreshCw aria-hidden="true" />}
            Refresh
          </Button>
        }
      />

      {error && <Alert variant="error" title="Health could not be checked">The gateway did not respond.</Alert>}
      {overall && (
        <Alert variant={overall.variant} title={overall.title}>
          {overall.text}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />)
          : health?.services.map((s) => {
              const up = s.status === 'UP';
              return (
                <Card key={s.name} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-9 w-9 items-center justify-center rounded-lg',
                          up ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                        )}
                      >
                        <Server className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{s.name}</p>
                        <p className="font-mono text-xs text-slate-500">{s.url.replace(/^https?:\/\//, '')}</p>
                      </div>
                    </div>
                    <Badge variant={up ? 'completed' : 'failed'} dot>
                      {up ? 'Up' : 'Down'}
                    </Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                    <span>Response {s.responseTime ?? '—'} ms</span>
                    <span>{new Date(s.lastChecked).toLocaleTimeString()}</span>
                  </div>
                </Card>
              );
            })}
      </div>
    </div>
  );
}
