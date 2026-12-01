import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, GitBranch, Info, MapPin } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { useToast } from '@/app/providers/ToastContext';
import { hasPermission, PERMISSIONS } from '@/app/permissions/permissions';
import { INTERVENTION_STATUS_META } from '@/constants/status';
import { apiService } from '@/services/api';
import type {
  Intervention,
  InterventionMetrics,
  InterventionStatus,
} from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, InsufficientDataBanner, LoadingState } from '@/components/ui/States';
import { BeforeAfterInterventionChart } from '@/components/charts/AnalyticsCharts';
import { formatDateTime, formatSignedDelta } from '@/utils/formatters';

export function InterventionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { pushToast } = useToast();
  const canManage = hasPermission(user, PERMISSIONS.MANAGE_INTERVENTION);

  const [intervention, setIntervention] = useState<Intervention | null>(null);
  const [metrics, setMetrics] = useState<InterventionMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<InterventionStatus>('in_progress');
  const [progressNote, setProgressNote] = useState('');
  const [completionDate, setCompletionDate] = useState('2026-12-01');
  const [updating, setUpdating] = useState(false);

  const loadDetail = (signal?: AbortSignal) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([
      apiService.getInterventionById(id, signal),
      apiService.getInterventionMetrics(id, signal),
    ])
      .then(([iv, m]) => {
        setIntervention(iv);
        setMetrics(m);
        setNextStatus(iv.status);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load intervention detail.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadDetail(controller.signal);
    return () => controller.abort();
  }, [id]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intervention) return;
    if (!progressNote.trim()) {
      pushToast({
        title: 'Progress note required',
        description: 'Enter a brief operational update before saving status.',
        variant: 'error',
      });
      return;
    }
    setUpdating(true);
    try {
      const updated = await apiService.updateInterventionStatus(intervention.id, {
        status: nextStatus,
        note: progressNote,
        actualCompletionDate: nextStatus === 'completed' ? completionDate : null,
      });
      setIntervention(updated);
      const refreshedMetrics = await apiService.getInterventionMetrics(intervention.id);
      setMetrics(refreshedMetrics);
      setProgressNote('');
      pushToast({
        title: `Intervention ${updated.code} updated to ${INTERVENTION_STATUS_META[updated.status].label}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <LoadingState label="Loading intervention & outcome metrics..." />;
  if (error || !intervention) {
    return (
      <div className="space-y-4">
        <Link to="/interventions">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Interventions
          </Button>
        </Link>
        <ErrorState message={error ?? 'Intervention not found.'} />
      </div>
    );
  }

  const statusMeta = INTERVENTION_STATUS_META[intervention.status];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${intervention.code}: ${intervention.title}`}
        subtitle={`${intervention.departmentName} • ${intervention.location}`}
        breadcrumbs={[
          { label: 'Prevention & Action' },
          { label: 'Intervention Tracker', to: '/interventions' },
          { label: intervention.code },
        ]}
        actions={
          <Link to="/interventions">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              All Interventions
            </Button>
          </Link>
        }
      />

      {/* Origin & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          <Badge tone={intervention.originType === 'from_ai_recommendation' ? 'info' : 'neutral'}>
            {intervention.originType === 'from_ai_recommendation'
              ? 'Originated from AI Recommendation (Officer Approved)'
              : 'Officer-Initiated Intervention'}
          </Badge>
          <span className="inline-flex items-center gap-1 text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {intervention.location}
          </span>
        </div>
        <div className="text-slate-600">
          Officer: <strong className="text-slate-900">{intervention.responsibleOfficer}</strong> •
          Target: <strong>{intervention.targetCompletionDate}</strong>
          {intervention.actualCompletionDate && (
            <>
              {' '}
              • Completed: <strong className="text-emerald-700">{intervention.actualCompletionDate}</strong>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Scope, Before-and-After Outcome Analysis, Related Complaints */}
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-md border border-slate-200 bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Action Scope & Evidence Links</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{intervention.description}</p>

            <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs">
              {intervention.hypothesisId && (
                <Link
                  to={`/root-causes/${intervention.hypothesisId}`}
                  className="inline-flex items-center gap-1.5 font-medium text-blue-800 hover:underline"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Root Cause: {intervention.hypothesisTitle}
                </Link>
              )}
              <span className="text-slate-600">
                Linked Complaints: <strong>{intervention.relatedComplaintIds.length}</strong>{' '}
                {intervention.relatedComplaintIds.map((cid, i) => (
                  <React.Fragment key={cid}>
                    {i > 0 && ', '}
                    <Link to={`/complaints/${cid}`} className="text-blue-800 hover:underline">
                      {cid}
                    </Link>
                  </React.Fragment>
                ))}
              </span>
            </div>
          </section>

          {/* Before-and-After Outcome Measurement */}
          <section className="rounded-md border border-slate-200 bg-white p-4 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Before-and-After Complaint Measurement
              </h2>
              <p className="text-xs text-slate-500">
                Compares observed complaint volume before and after intervention implementation.
              </p>
            </div>

            {!metrics || !metrics.hasSufficientData ? (
              <InsufficientDataBanner
                title="Insufficient Post-Intervention Observation Data"
                message={
                  metrics?.insufficientDataReason ||
                  'Outcome comparison requires completion of the intervention and a post-implementation measurement window.'
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-500">Baseline Volume (Before)</p>
                    <p className="mt-1 text-xl font-semibold text-slate-900">
                      {metrics.baselineComplaintCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {metrics.baselinePeriodLabel}
                    </p>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-500">Observed Volume (After)</p>
                    <p className="mt-1 text-xl font-semibold text-blue-900">
                      {metrics.postComplaintCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{metrics.postPeriodLabel}</p>
                  </div>
                  <div className="rounded border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] text-slate-500">Observed Change</p>
                    <p className="mt-1 text-xl font-semibold text-emerald-700">
                      {formatSignedDelta(metrics.absoluteChange)}{' '}
                      {metrics.percentageChange !== null ? `(${metrics.percentageChange}%)` : ''}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Association over measured periods
                    </p>
                  </div>
                </div>

                {metrics.dailySeries.length > 0 && (
                  <BeforeAfterInterventionChart series={metrics.dailySeries} />
                )}

                <div className="flex items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <p>{metrics.disclaimer}</p>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right: Progress Timeline & Status Update Form */}
        <div className="space-y-5 lg:col-span-4">
          {canManage && (
            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-slate-900">Update Progress & Status</h2>
              <form onSubmit={handleStatusUpdate} className="mt-3 space-y-3">
                <Select
                  label="Intervention Status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as InterventionStatus)}
                >
                  <option value="proposed">Proposed</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </Select>

                {nextStatus === 'completed' && (
                  <Input
                    label="Actual Completion Date"
                    type="date"
                    value={completionDate}
                    onChange={(e) => setCompletionDate(e.target.value)}
                  />
                )}

                <Textarea
                  label="Progress Note"
                  required
                  value={progressNote}
                  onChange={(e) => setProgressNote(e.target.value)}
                  placeholder="Describe field work completed, approvals, or blockers..."
                />

                <Button type="submit" variant="primary" isLoading={updating} className="w-full">
                  Record Update
                </Button>
              </form>
            </section>
          )}

          <section className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Action Timeline ({intervention.progressUpdates.length})
            </h2>
            <ol className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
              {intervention.progressUpdates.map((pu) => {
                const puMeta = INTERVENTION_STATUS_META[pu.statusAfter];
                return (
                  <li key={pu.id} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-800" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={puMeta.tone}>{puMeta.label}</Badge>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(pu.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">{pu.note}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">By {pu.authorName}</p>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
