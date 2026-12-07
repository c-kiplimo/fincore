import type { Metadata } from 'next';
import { PageHeader } from '@fincore/ui';
import { ReportsPanel } from '@/components/features/reports/ReportsPanel';

export const metadata: Metadata = { title: 'Reports' };

export default function ReportsPage() {
  return (
    <div>
      <PageHeader title="Reports" description="Platform-wide or per-merchant exports of payments, revenue, fees and disputes." />
      <ReportsPanel allowMerchantFilter />
    </div>
  );
}
