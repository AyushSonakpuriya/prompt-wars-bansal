import React from 'react';
import { AlertTriangle, Database, Inbox, Info, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({ label = 'Loading records...' }: { label?: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-6" role="status" aria-busy="true">
      <div className="flex items-center gap-3 text-sm text-slate-600">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-800" />
        <span>{label}</span>
      </div>
      <div className="mt-4 space-y-2.5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-slate-200 bg-white px-6 py-10 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slate-600">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-md border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
        <div>
          <h3 className="text-sm font-semibold text-red-900">{title}</h3>
          <p className="mt-0.5 text-xs text-red-800">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function InsufficientDataBanner({
  title = 'Analysis Pending / Insufficient Data',
  message,
}: {
  title?: string;
  message: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-700">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
      <div>
        <p className="font-semibold text-slate-800">{title}</p>
        <p className="mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
  );
}

export function DemoDataNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
      role="note"
    >
      <Database className="h-3.5 w-3.5 shrink-0 text-amber-700" />
      <span>
        <strong>SIMULATED DEMO DATA:</strong>{' '}
        {compact
          ? 'Synthetic Indore records shown in local demo mode (not live CM Helpline 181 figures).'
          : 'Records, coordinates, and model outputs shown here are synthetic Indore demonstration data for local evaluation and do not represent actual CM Helpline 181 statistics.'}
      </span>
    </div>
  );
}
