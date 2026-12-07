import type { Metadata } from 'next';
import { PageHeader } from '@fincore/ui';
import { WebhookConfig } from '@/components/features/settings/WebhookConfig';

export const metadata: Metadata = { title: 'Webhooks' };

export default function WebhooksPage() {
  return (
    <div>
      <PageHeader title="Webhooks" description="Get notified on your servers when payments, payouts and disputes change." />
      <WebhookConfig />
    </div>
  );
}
