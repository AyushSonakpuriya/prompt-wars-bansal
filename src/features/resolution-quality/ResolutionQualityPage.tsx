import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, Info, RotateCcw } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import { COMPLAINT_STATUS_META, LANGUAGE_LABELS } from '@/constants/status';
import { apiService } from '@/services/api';
import type { Complaint, ComplaintCluster } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, InsufficientDataBanner, LoadingState } from '@/components/ui/States';
import { formatDateTime, formatScorePercent } from '@/utils/formatters';

export function ResolutionQualityPage() {
  const { user } = useAuth();
  const deptScope = getEffectiveDepartmentScope(user);

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [clusters, setClusters] = useState<ComplaintCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewFilter, setViewFilter] = useState<'all_flagged' | 'reopened' | 'pending_score'>(
    'all_flagged',
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadRecords = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    Promise.all([
      apiService.getComplaints({ departmentId: deptScope, page: 1, pageSize: 100 }, signal),
      apiService.getClusters(deptScope, signal),
    ])
      .then(([cmpRes, clu]) => {
        setComplaints(cmpRes.items);
        setClusters(clu);
        const firstFlagged = cmpRes.items.find(
          (c) => c.status === 'reopened' || c.isRepeatIndicator || c.repeatRiskScore === null,
        );
        setSelectedId(firstFlagged?.id ?? cmpRes.items[0]?.id ?? null);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load resolution quality data.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadRecords(controller.signal);
    return () => controller.abort();
  }, [deptScope]);

  const flaggedComplaints = complaints.filter((c) => {
    if (viewFilter === 'reopened') return c.status === 'reopened';
    if (viewFilter === 'pending_score') return c.repeatRiskScore === null;
    return (
      c.status === 'reopened' ||
      c.isRepeatIndicator ||
      c.similarResolvedComplaintIds.length > 0 ||
      c.repeatRiskScore === null
    );
  });

  const selected =
    flaggedComplaints.find((c) => c.id === selectedId) ?? flaggedComplaints[0] ?? null;

  const priorResolvedPeers = selected
    ? complaints.filter((c) => selected.similarResolvedComplaintIds.includes(c.id))
    : [];

  const linkedCluster = selected?.clusterId
    ? clusters.find((cl) => cl.id === selected.clusterId) ?? null
    : null;

  const reopenedCount = complaints.filter((c) => c.status === 'reopened').length;
  const repeatCount = complaints.filter((c) => c.isRepeatIndicator).length;
  const pendingScoreCount = complaints.filter((c) => c.repeatRiskScore === null).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Resolution Quality & Repeat-Risk"
        subtitle="Identify reopened complaints and resolved cases followed by semantically similar grievances."
        breadcrumbs={[
          { label: 'Complaint Intelligence' },
          { label: 'Resolution Quality & Repeat-Risk' },
        ]}
      />

      {/* Non-punitive decision-support framing */}
      <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" />
        <p>
          <strong>Decision-Support Framing:</strong> Repeat-risk indicators highlight systemic
          infrastructure or workflow gaps where symptoms reappeared after closure. This module is
          strictly for root-cause investigation and not for punitive officer ranking.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Reopened Cases</p>
          <p className="mt-1 text-2xl font-semibold text-red-700">{reopenedCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Closed records reopened after recurrence</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Repeat-Indicator Complaints</p>
          <p className="mt-1 text-2xl font-semibold text-amber-700">{repeatCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Linked to recurring cluster patterns</p>
        </div>
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Repeat-Risk Analysis Pending</p>
          <p className="mt-1 text-2xl font-semibold text-slate-800">{pendingScoreCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Awaiting backend model calculation</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-4 py-3">
        <span className="text-xs font-medium text-slate-700">
          Showing {flaggedComplaints.length} complaint(s) for resolution-quality review
        </span>
        <div className="w-64">
          <Select
            aria-label="Filter resolution quality view"
            value={viewFilter}
            onChange={(e) => setViewFilter(e.target.value as typeof viewFilter)}
          >
            <option value="all_flagged">All Reopened, Repeat & Pending</option>
            <option value="reopened">Reopened Complaints Only</option>
            <option value="pending_score">Analysis Pending Only</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading resolution-quality records..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadRecords()} />
      ) : flaggedComplaints.length === 0 ? (
        <EmptyState
          title="No flagged resolution-quality records"
          description="No reopened or repeat-flagged complaints match the current filter."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left List */}
          <div className="space-y-2.5 lg:col-span-5">
            {flaggedComplaints.map((c) => {
              const active = selected?.id === c.id;
              const statusMeta = COMPLAINT_STATUS_META[c.status];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full rounded-md border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-700 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-900">
                      {c.referenceCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                      {c.repeatRiskScore !== null ? (
                        <Badge tone={c.repeatRiskScore >= 0.75 ? 'danger' : 'warning'}>
                          Risk {formatScorePercent(c.repeatRiskScore)}
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Analysis pending</Badge>
                      )}
                    </div>
                  </div>
                  <p
                    lang={c.language === 'hi' ? 'hi' : 'en'}
                    className="mt-1.5 text-xs font-semibold text-slate-900 font-multilingual line-clamp-2"
                  >
                    {c.title}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {c.departmentName} • {c.locality}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Investigation & Comparison Panel */}
          <div className="rounded-md border border-slate-200 bg-white p-5 lg:col-span-7 space-y-4 h-fit">
            {selected && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <RotateCcw className="h-4 w-4 text-amber-700" />
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {selected.referenceCode}
                      </span>
                      <Badge tone="neutral">{LANGUAGE_LABELS[selected.language]}</Badge>
                    </div>
                    <h2
                      lang={selected.language === 'hi' ? 'hi' : 'en'}
                      className="mt-1.5 text-base font-semibold text-slate-900 font-multilingual"
                    >
                      {selected.title}
                    </h2>
                  </div>
                  <Link
                    to={`/complaints/${selected.id}`}
                    className="text-xs font-semibold text-blue-800 hover:underline"
                  >
                    Open full complaint →
                  </Link>
                </div>

                <p
                  lang={selected.language === 'hi' ? 'hi' : 'en'}
                  className="text-xs text-slate-700 leading-relaxed font-multilingual"
                >
                  {selected.description}
                </p>

                {/* Backend Repeat-Risk Assessment */}
                {selected.repeatRiskScore !== null ? (
                  <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">Backend Repeat-Risk Assessment</span>
                      <span className="font-semibold">
                        Score: {formatScorePercent(selected.repeatRiskScore)}
                      </span>
                    </div>
                    <p className="mt-1">
                      {selected.repeatRiskReason ||
                        'Flagged due to semantic similarity with prior complaints in the same ward/department.'}
                    </p>
                  </div>
                ) : (
                  <InsufficientDataBanner
                    title="Repeat-Risk Score Pending"
                    message="The backend has not yet calculated a repeat-risk score for this complaint. No synthetic risk value is generated on the client."
                  />
                )}

                {/* Resolution & Reopening History */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Resolution & Reopen History
                  </h3>
                  {selected.resolutionHistory.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      No prior closure recorded on this specific ticket ID.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {selected.resolutionHistory.map((r, i) => (
                        <div key={i} className="rounded border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              Resolved by {r.resolvedByOfficer}
                            </span>
                            <span className="text-slate-500">{formatDateTime(r.resolvedAt)}</span>
                          </div>
                          <p className="mt-1 text-slate-700">{r.resolutionSummary}</p>
                          {r.wasReopened && (
                            <p className="mt-1.5 font-medium text-red-800">
                              Reopened {formatDateTime(r.reopenedAt)}: {r.reopenReason}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Comparison with Prior Resolved Complaints */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Similar Previously Resolved Cases ({priorResolvedPeers.length})
                  </h3>
                  {priorResolvedPeers.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      No similar previously resolved tickets linked yet.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {priorResolvedPeers.map((peer) => (
                        <div key={peer.id} className="rounded border border-slate-200 p-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-semibold text-blue-900">
                              {peer.referenceCode}
                            </span>
                            <Link
                              to={`/complaints/${peer.id}`}
                              className="font-medium text-blue-800 hover:underline"
                            >
                              Compare →
                            </Link>
                          </div>
                          <p className="mt-1 font-medium text-slate-900">{peer.title}</p>
                          {peer.resolutionHistory[0] && (
                            <p className="mt-1 text-slate-600">
                              Prior action ({formatDateTime(peer.resolutionHistory[0].resolvedAt)}):{' '}
                              {peer.resolutionHistory[0].resolutionSummary}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {linkedCluster?.relatedHypothesisId && (
                  <div className="border-t border-slate-200 pt-3">
                    <Link
                      to={`/root-causes/${linkedCluster.relatedHypothesisId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      Navigate to Associated Root-Cause Hypothesis ({linkedCluster.code}) →
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
