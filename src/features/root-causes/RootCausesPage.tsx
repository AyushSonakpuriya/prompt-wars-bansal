import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, GitBranch, MapPin, Network } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import { HYPOTHESIS_STATUS_META } from '@/constants/status';
import { apiService } from '@/services/api';
import type { HypothesisReviewStatus, RootCauseHypothesis } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { formatDate, formatScorePercent } from '@/utils/formatters';

export function RootCausesPage() {
  const { user } = useAuth();
  const deptScope = getEffectiveDepartmentScope(user);

  const [hypotheses, setHypotheses] = useState<RootCauseHypothesis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<HypothesisReviewStatus | ''>('');

  const loadHypotheses = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getHypotheses(deptScope, signal)
      .then(setHypotheses)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load root-cause hypotheses.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadHypotheses(controller.signal);
    return () => controller.abort();
  }, [deptScope]);

  const filtered = hypotheses.filter((h) =>
    statusFilter ? h.reviewStatus === statusFilter : true,
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Root-Cause Intelligence"
        subtitle="AI-generated hypotheses explaining probable underlying service-delivery failures. Inspect supporting complaints before verifying."
        breadcrumbs={[{ label: 'Complaint Intelligence' }, { label: 'Root-Cause Intelligence' }]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" />
          <p>
            <strong>AI Hypothesis vs Verified Finding:</strong> Generated hypotheses represent
            probable systemic causes inferred from complaint clusters and are never treated as
            established facts until reviewed and verified by an authorized department officer.
          </p>
        </div>
        <div className="w-52">
          <Select
            aria-label="Filter by review status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as HypothesisReviewStatus | '')}
          >
            <option value="">All Review Statuses</option>
            <option value="pending_review">Pending Review</option>
            <option value="accepted">Accepted by Officer</option>
            <option value="modified">Modified by Officer</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading root-cause hypotheses..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadHypotheses()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No root-cause hypotheses found"
          description="No hypotheses match the selected review status or department scope."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((hyp) => {
            const meta = HYPOTHESIS_STATUS_META[hyp.reviewStatus];
            return (
              <div
                key={hyp.id}
                className="rounded-md border border-slate-200 bg-white p-4 hover:border-blue-300 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-700">
                        <GitBranch className="h-3.5 w-3.5 text-blue-800" />
                        {hyp.code}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Badge tone="neutral">AI-Generated Hypothesis</Badge>
                      <Badge tone="info">{hyp.departmentName}</Badge>
                    </div>

                    <Link
                      to={`/root-causes/${hyp.id}`}
                      className="mt-2 block text-base font-semibold text-slate-900 hover:text-blue-800"
                    >
                      {hyp.title}
                    </Link>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      {hyp.hypothesisStatement}
                    </p>
                  </div>

                  <div className="shrink-0 text-right text-xs space-y-1">
                    <div className="rounded border border-slate-200 bg-slate-50 px-3 py-1.5">
                      <p className="text-lg font-semibold text-slate-900 leading-none">
                        {hyp.supportingComplaintCount}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">supporting complaints</p>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Confidence:{' '}
                      <strong>
                        {hyp.confidenceScore !== null
                          ? formatScorePercent(hyp.confidenceScore)
                          : 'Limited evidence'}
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      to={`/clusters/${hyp.clusterId}`}
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-800"
                    >
                      <Network className="h-3.5 w-3.5 text-slate-400" />
                      Cluster {hyp.clusterCode}
                    </Link>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {hyp.affectedLocalities.join(', ')}
                    </span>
                    <span>Generated {formatDate(hyp.generatedAt)}</span>
                  </div>
                  <Link
                    to={`/root-causes/${hyp.id}`}
                    className="font-semibold text-blue-800 hover:underline"
                  >
                    Inspect Evidence & Review →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
