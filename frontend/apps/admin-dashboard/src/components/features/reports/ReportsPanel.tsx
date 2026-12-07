'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Download, FileSpreadsheet, Trash2 } from 'lucide-react';
import type { Report, ReportType } from '@fincore/types';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  NativeSelect,
  Skeleton,
} from '@fincore/ui';
import { useDeleteReport, useGenerateReport, useReports } from '@fincore/api-client/hooks';
import { formatDate, formatDateTime } from '@fincore/utils';
import { reportsApi } from '@/lib/api';

const REPORT_TYPES: { id: ReportType; label: string; description: string }[] = [
  { id: 'TRANSACTIONS', label: 'Transactions', description: 'Every payment with amounts, fees, tax and net' },
  { id: 'REVENUE', label: 'Revenue summary', description: 'Daily gross, refunds, fees and net per currency' },
  { id: 'TAX', label: 'Fees & tax', description: 'Daily fees charged and tax on those fees' },
  { id: 'DISPUTES', label: 'Disputes', description: 'Chargebacks with amounts, fees and outcomes' },
];

const STATUS_VARIANT: Record<Report['status'], 'completed' | 'processing' | 'pending' | 'failed'> = {
  COMPLETED: 'completed',
  PROCESSING: 'processing',
  PENDING: 'pending',
  FAILED: 'failed',
};

function isoDay(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/** Generate CSV reports and download earlier ones. Administrators may scope a report to one merchant. */
export function ReportsPanel({ allowMerchantFilter = false }: { allowMerchantFilter?: boolean }) {
  const [type, setType] = useState<ReportType>('TRANSACTIONS');
  const [startDate, setStartDate] = useState(isoDay(-30));
  const [endDate, setEndDate] = useState(isoDay(0));
  const [merchantId, setMerchantId] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);

  const { data: reports, isLoading } = useReports(reportsApi, {});
  const generate = useGenerateReport(reportsApi, {
    onSuccess: (r) =>
      r.status === 'FAILED'
        ? toast.error(r.errorMessage || 'The report could not be generated')
        : toast.success(`Report ready: ${r.rowCount ?? 0} rows`),
    onError: (e) => toast.error(e.message || 'The report could not be generated'),
  });
  const remove = useDeleteReport(reportsApi, {
    onSuccess: () => toast.success('Report deleted'),
    onError: (e) => toast.error(e.message || 'Delete failed'),
  });

  const invalidRange = !startDate || !endDate || startDate > endDate;

  const download = async (report: Report) => {
    setDownloading(report.id);
    try {
      const blob = await reportsApi.downloadReport(report.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.type.toLowerCase()}-${report.startDate}-to-${report.endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error((e as Error).message || 'Download failed');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardHeader>
          <CardTitle>New report</CardTitle>
          <CardDescription>CSV, up to one year of data.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (invalidRange) return;
              generate.mutate({
                type,
                format: 'CSV',
                startDate,
                endDate,
                merchantId: allowMerchantFilter && merchantId.trim() ? merchantId.trim() : undefined,
              });
            }}
          >
            <fieldset className="space-y-2">
              <legend className="mb-1.5 text-sm font-medium text-slate-700">Report</legend>
              {REPORT_TYPES.map((t) => (
                <label
                  key={t.id}
                  className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${
                    type === t.id ? 'border-brand-600 bg-brand-50/50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-type"
                    value={t.id}
                    checked={type === t.id}
                    onChange={() => setType(t.id)}
                    className="mt-0.5 accent-[#047857]"
                  />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{t.label}</span>
                    <span className="block text-xs text-slate-500">{t.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Input label="From" type="date" value={startDate} max={endDate} onChange={(e) => setStartDate(e.target.value)} />
              <Input
                label="To"
                type="date"
                value={endDate}
                min={startDate}
                max={isoDay(0)}
                onChange={(e) => setEndDate(e.target.value)}
                error={invalidRange && startDate && endDate ? 'Must be after the start date' : undefined}
              />
            </div>
            {allowMerchantFilter && (
              <Input
                label="Merchant (optional)"
                placeholder="mer_… — leave empty for all merchants"
                value={merchantId}
                onChange={(e) => setMerchantId(e.target.value)}
              />
            )}
            <Button type="submit" className="w-full" loading={generate.isPending} disabled={invalidRange}>
              <FileSpreadsheet aria-hidden="true" />
              Generate report
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Generated reports</CardTitle>
          <CardDescription>Kept until you delete them.</CardDescription>
        </CardHeader>
        {isLoading ? (
          <CardContent className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        ) : !reports || reports.length === 0 ? (
          <EmptyState
            icon={<FileSpreadsheet />}
            title="No reports yet"
            description="Generate your first report to download it as CSV."
          />
        ) : (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <FileSpreadsheet className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">
                    {REPORT_TYPES.find((t) => t.id === r.type)?.label ?? r.type}
                    {r.merchantId && allowMerchantFilter ? <span className="font-mono text-slate-500"> · {r.merchantId}</span> : null}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDate(r.startDate)} – {formatDate(r.endDate)} · {r.rowCount ?? 0} rows · {formatDateTime(r.createdAt)}
                  </p>
                </div>
                <Badge variant={STATUS_VARIANT[r.status]} dot>
                  {r.status.charAt(0) + r.status.slice(1).toLowerCase()}
                </Badge>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={r.status !== 'COMPLETED'}
                    loading={downloading === r.id}
                    onClick={() => download(r)}
                  >
                    <Download aria-hidden="true" />
                    CSV
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    aria-label="Delete report"
                    onClick={() => remove.mutate(r.id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
