import React from 'react';
import type { BadgeTone } from '@/constants/status';
import { cn } from '@/utils/formatters';

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-500',
  info: 'bg-sky-600',
  success: 'bg-emerald-600',
  warning: 'bg-amber-600',
  danger: 'bg-red-600',
};

export function Badge({ tone = 'neutral', children, icon, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium leading-4 whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon ? (
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_CLASSES[tone])} aria-hidden="true" />
      )}
      <span>{children}</span>
    </span>
  );
}
