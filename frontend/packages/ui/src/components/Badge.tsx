import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../utils/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
  {
    variants: {
      variant: {
        default: 'bg-slate-50 text-slate-700 ring-slate-500/20',
        success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
        warning: 'bg-amber-50 text-amber-800 ring-amber-600/20',
        error: 'bg-red-50 text-red-700 ring-red-600/20',
        info: 'bg-sky-50 text-sky-700 ring-sky-600/20',
        pending: 'bg-amber-50 text-amber-800 ring-amber-600/20',
        processing: 'bg-sky-50 text-sky-700 ring-sky-600/20',
        completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
        failed: 'bg-red-50 text-red-700 ring-red-600/20',
        canceled: 'bg-slate-50 text-slate-600 ring-slate-500/20',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

const dotColors: Record<string, string> = {
  default: 'bg-slate-400',
  success: 'bg-emerald-500',
  completed: 'bg-emerald-500',
  warning: 'bg-amber-500',
  pending: 'bg-amber-500',
  error: 'bg-red-500',
  failed: 'bg-red-500',
  info: 'bg-sky-500',
  processing: 'bg-sky-500',
  canceled: 'bg-slate-400',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {
  /** Shows a small status dot before the label. */
  dot?: boolean;
}

function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dotColors[variant ?? 'default'])} aria-hidden="true" />}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
