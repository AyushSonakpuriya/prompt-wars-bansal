import { useEffect, useState } from 'react';
import { Server, Cpu, Database, Info } from 'lucide-react';
import { apiConfigSummary, apiService } from '@/services/api';
import { resetMockStore } from '@/services/mock/mockAdapter';
import { useToast } from '@/app/providers/ToastContext';
import type { SystemSettingsState } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';

export function SystemSettingsPage() {
  const { pushToast } = useToast();
  const [settings, setSettings] = useState<SystemSettingsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadSettings = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getSettings(signal)
      .then(setSettings)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load settings.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadSettings(controller.signal);
    return () => controller.abort();
  }, []);

  if (loading) return <LoadingState label="Loading system configuration..." />;
  if (error || !settings) {
    return (
      <ErrorState message={error ?? 'Settings unavailable.'} onRetry={() => loadSettings()} />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="System Settings & Integration Readiness"
        subtitle="Inspect active data adapter configuration, planned FastAPI intelligence services, and demo controls."
        breadcrumbs={[{ label: 'Administration' }, { label: 'System Settings' }]}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* API & Data Adapter Card */}
        <section className="rounded-md border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-blue-800" />
              <h2 className="text-sm font-semibold text-slate-900">Backend & Data Interface</h2>
            </div>
            <Badge tone={apiConfigSummary.isMockDataMode ? 'warning' : 'success'}>
              {apiConfigSummary.isMockDataMode ? 'Mock Demo Adapter' : 'FastAPI REST Connected'}
            </Badge>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">VITE_API_BASE_URL</dt>
              <dd className="font-mono text-slate-900">
                {apiConfigSummary.apiBaseUrl ?? 'Not set (defaulting to local mock adapter)'}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Geographic Focus</dt>
              <dd className="font-medium text-slate-900">{settings.defaultCityFocus}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Direct Database Access</dt>
              <dd className="font-medium text-emerald-700">
                Disabled (Frontend communicates only via FastAPI REST)
              </dd>
            </div>
          </dl>

          {apiConfigSummary.isMockDataMode && (
            <div className="border-t border-slate-200 pt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600">
                Reset in-memory demo complaints, reviews, and interventions to initial seed state:
              </span>
              <Button size="sm" variant="outline" onClick={() => setConfirmReset(true)}>
                Reset Demo State
              </Button>
            </div>
          )}
        </section>

        {/* Planned Intelligence Stack */}
        <section className="rounded-md border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-blue-800" />
            <h2 className="text-sm font-semibold text-slate-900">
              Intelligence Engine Integration Status
            </h2>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Semantic Embeddings</dt>
              <dd className="font-medium text-slate-900 text-right">{settings.semanticModelName}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Anomaly & Cluster Pipeline</dt>
              <dd>
                <Badge tone="warning">{settings.anomalyEngineStatus}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Gemini Root-Cause Summaries</dt>
              <dd>
                <Badge tone="warning">{settings.llmExplanationEngineStatus}</Badge>
              </dd>
            </div>
          </dl>

          <p className="text-xs text-slate-600 leading-relaxed">{settings.repeatRiskThresholdNote}</p>
        </section>
      </div>

      {/* Future Backend-Persisted Configuration Placeholders */}
      <section className="rounded-md border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-slate-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Pending Backend Configuration Controls
          </h2>
        </div>
        <div className="flex items-start gap-2.5 rounded border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <p>
            Editable threshold settings (DBSCAN/HDBSCAN clustering radius, cosine similarity cutoffs,
            Isolation Forest sensitivity, and Helpline 181 webhook sync intervals) require backend
            persistence endpoints (`PATCH /settings`) in FastAPI and are intentionally disabled
            until connected.
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetMockStore();
          setConfirmReset(false);
          pushToast({
            title: 'Demo dataset reset',
            description: 'All synthetic Indore records restored to initial seed state.',
            variant: 'info',
          });
        }}
        title="Reset Local Demo Dataset?"
        description="This will revert all complaint records, hypothesis reviews, interventions, users, and audit entries created during this demo session back to the initial Indore seed data."
        confirmLabel="Reset Demo Data"
      />
    </div>
  );
}
