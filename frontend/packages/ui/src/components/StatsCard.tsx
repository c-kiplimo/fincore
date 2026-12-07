import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Skeleton } from './Skeleton';
import { cn } from '../utils/cn';

export interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: number;
    isPositive?: boolean;
    label?: string;
  };
  icon?: React.ReactNode;
  loading?: boolean;
  className?: string;
  valueClassName?: string;
  /** Optional mini chart: a list of values, oldest first. */
  sparkline?: number[];
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const width = 96;
  const height = 28;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * width},${height - ((v - min) / range) * (height - 4) - 2}`)
    .join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="text-brand-600" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** A single headline figure with label, optional icon, trend and sparkline. */
export function StatsCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  loading,
  className,
  valueClassName,
  sparkline,
}: StatsCardProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        {icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 [&_svg]:size-4">
            {icon}
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
      ) : (
        <>
          <p className={cn('mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums', valueClassName)}>
            {value}
          </p>
          <div className="mt-1 flex items-end justify-between gap-2">
            <div className="flex min-h-5 items-center gap-2 text-sm">
              {trend && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 font-medium tabular-nums',
                    trend.isPositive === false ? 'text-red-600' : 'text-emerald-600'
                  )}
                >
                  {trend.isPositive === false ? (
                    <ArrowDownRight className="size-4" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  )}
                  {Math.abs(trend.value)}%
                </span>
              )}
              {(trend?.label || subtitle) && <span className="text-slate-500">{trend?.label ?? subtitle}</span>}
            </div>
            {sparkline && <Sparkline values={sparkline} />}
          </div>
        </>
      )}
    </div>
  );
}
