import type { Metadata } from 'next';
import { PageHeader } from '@fincore/ui';
import { ReportsPanel } from '@/components/features/reports/ReportsPanel';

export const metadata: Metadata = { title: 'Reports' };

export default function ReportsPage() {
  return (
    <div>
      <PageHeader title="Reports" description="Export your transactions, revenue, fees and disputes as CSV." />
      <ReportsPanel />
    </div>
  );
}
