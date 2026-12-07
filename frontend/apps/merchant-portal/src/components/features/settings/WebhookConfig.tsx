'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff, Send, Webhook } from 'lucide-react';
import { WEBHOOK_EVENT_TYPES, type WebhookEventType } from '@fincore/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Skeleton,
} from '@fincore/ui';
import { useTestWebhook, useUpdateWebhookConfig, useWebhookConfig, useWebhookEvents } from '@fincore/api-client/hooks';
import { formatDateTime } from '@fincore/utils';
import { settingsApi } from '@/lib/api';

const DELIVERY_VARIANT = { DELIVERED: 'completed', PENDING: 'pending', FAILED: 'failed' } as const;

/** Webhook endpoint settings, signing secret and the delivery log. */
export function WebhookConfig() {
  const { data: config, isLoading, error } = useWebhookConfig(settingsApi, { retry: false });
  const notConfigured = (error as { response?: { status?: number } } | null)?.response?.status === 404;
  const { data: deliveries, isLoading: deliveriesLoading } = useWebhookEvents(settingsApi, { limit: 25 }, {
    enabled: !!config,
  });

  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<WebhookEventType[]>(WEBHOOK_EVENT_TYPES.map((e) => e.id));
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    if (config) {
      setUrl(config.url);
      setEvents(config.events as WebhookEventType[]);
    }
  }, [config]);

  const save = useUpdateWebhookConfig(settingsApi, {
    onSuccess: () => toast.success('Webhook endpoint saved'),
    onError: (e) => toast.error(e.message || 'Could not save the endpoint'),
  });
  const test = useTestWebhook(settingsApi, {
    onSuccess: (d) =>
      d.status === 'DELIVERED'
        ? toast.success(`Test event delivered (HTTP ${d.responseStatus})`)
        : toast.error(`Test event failed: ${d.failureReason ?? 'no response'}`),
    onError: (e) => toast.error(e.message || 'Could not send a test event'),
  });

  if (isLoading) {
    return <Skeleton className="h-80 w-full" />;
  }
  if (error && !notConfigured) {
    return <Alert variant="error" title="Webhook settings could not be loaded">Try again in a moment.</Alert>;
  }

  const toggle = (id: WebhookEventType) =>
    setEvents((current) => (current.includes(id) ? current.filter((e) => e !== id) : [...current, id]));
  const validUrl = /^https:\/\/.+/i.test(url.trim());
  const active = config?.status !== 'INACTIVE';

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>Endpoint</CardTitle>
              <CardDescription>We POST signed JSON events to this HTTPS URL and retry failures with backoff.</CardDescription>
            </div>
            {config && (
              <Badge variant={active ? 'completed' : 'canceled'} dot>
                {active ? 'Enabled' : 'Disabled'}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <Input
            label="Endpoint URL"
            placeholder="https://example.com/webhooks/fincore"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            error={url && !validUrl ? 'Use an https:// URL' : undefined}
          />
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Events</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {WEBHOOK_EVENT_TYPES.map((e) => (
                <label
                  key={e.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-sm hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={events.includes(e.id)}
                    onChange={() => toggle(e.id)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#047857]"
                  />
                  <span className="font-medium text-slate-800">{e.label}</span>
                  <code className="ml-auto text-xs text-slate-400">{e.id}</code>
                </label>
              ))}
            </div>
          </fieldset>
          {config && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">Signing secret</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-700">
                  {showSecret ? config.secret : '••••••••••••••••••••••••••••'}
                </code>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={showSecret ? 'Hide secret' : 'Show secret'}
                  onClick={() => setShowSecret((s) => !s)}
                >
                  {showSecret ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Verify the <code>FinCore-Signature</code> header: HMAC-SHA256 of <code>{'{t}.{body}'}</code> with this secret.
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex-wrap justify-end">
          {config && (
            <>
              <Button
                variant="ghost"
                onClick={() => save.mutate({ status: active ? 'INACTIVE' : 'ACTIVE' })}
                disabled={save.isPending}
              >
                {active ? 'Disable' : 'Enable'}
              </Button>
              <Button variant="outline" onClick={() => test.mutate()} loading={test.isPending}>
                <Send aria-hidden="true" />
                Send test event
              </Button>
            </>
          )}
          <Button
            onClick={() => save.mutate({ url: url.trim(), events })}
            loading={save.isPending}
            disabled={!validUrl || events.length === 0}
          >
            {config ? 'Save changes' : 'Add endpoint'}
          </Button>
        </CardFooter>
      </Card>

      {config && (
        <Card>
          <CardHeader>
            <CardTitle>Recent deliveries</CardTitle>
            <CardDescription>The last 25 events sent to your endpoint.</CardDescription>
          </CardHeader>
          {deliveriesLoading ? (
            <CardContent>
              <Skeleton className="h-24 w-full" />
            </CardContent>
          ) : !deliveries || deliveries.length === 0 ? (
            <EmptyState icon={<Webhook />} title="No deliveries yet" description="Events appear here as they happen." />
          ) : (
            <div className="overflow-x-auto border-t border-slate-100">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/80 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Event</th>
                    <th className="px-5 py-2.5">Status</th>
                    <th className="px-5 py-2.5">Response</th>
                    <th className="px-5 py-2.5">Attempts</th>
                    <th className="px-5 py-2.5">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td className="px-5 py-3 font-mono text-xs text-slate-700">{d.type}</td>
                      <td className="px-5 py-3">
                        <Badge variant={DELIVERY_VARIANT[d.status]} dot>
                          {d.status.charAt(0) + d.status.slice(1).toLowerCase()}
                        </Badge>
                      </td>
                      <td className="max-w-xs truncate px-5 py-3 text-slate-600" title={d.failureReason ?? undefined}>
                        {d.responseStatus ? `HTTP ${d.responseStatus}` : d.failureReason ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{d.attempts}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-500">{formatDateTime(d.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
