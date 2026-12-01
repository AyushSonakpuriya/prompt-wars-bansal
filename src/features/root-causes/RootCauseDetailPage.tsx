import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Lightbulb,
  MapPin,
  Network,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { useToast } from '@/app/providers/ToastContext';
import { hasPermission, PERMISSIONS } from '@/app/permissions/permissions';
import { COMPLAINT_STATUS_META, HYPOTHESIS_STATUS_META, LANGUAGE_LABELS } from '@/constants/status';
import { apiService } from '@/services/api';
import type {
  Complaint,
  HypothesisReviewStatus,
  Recommendation,
  RootCauseHypothesis,
} from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Textarea } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, InsufficientDataBanner, LoadingState } from '@/components/ui/States';
import { formatDateTime, formatScorePercent } from '@/utils/formatters';

export function RootCauseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { pushToast } = useToast();
  const canReview = hasPermission(user, PERMISSIONS.REVIEW_HYPOTHESIS);

  const [hypothesis, setHypothesis] = useState<RootCauseHypothesis | null>(null);
  const [supportingComplaints, setSupportingComplaints] = useState<Complaint[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewNote, setReviewNote] = useState('');
  const [isEditingStatement, setIsEditingStatement] = useState(false);
  const [editedStatement, setEditedStatement] = useState('');
  const [editedProbableCause, setEditedProbableCause] = useState('');
  const [pendingAction, setPendingAction] = useState<HypothesisReviewStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = (signal?: AbortSignal) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    apiService
      .getHypothesisById(id, signal)
      .then(async (hyp) => {
        setHypothesis(hyp);
        setEditedStatement(hyp.hypothesisStatement);
        setEditedProbableCause(hyp.probableCause);
        const [clusterRes, recs] = await Promise.all([
          apiService.getClusterById(hyp.clusterId, signal).catch(() => null),
          apiService.getRecommendations(hyp.departmentId, signal).catch(() => []),
        ]);
        if (clusterRes) {
          setSupportingComplaints(clusterRes.complaints);
        }
        setRecommendations(recs.filter((r) => r.hypothesisId === hyp.id));
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load hypothesis.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [id]);

  const confirmReviewAction = async () => {
    if (!hypothesis || !pendingAction) return;
    setSubmitting(true);
    try {
      const updated = await apiService.reviewHypothesis(hypothesis.id, {
        status: pendingAction,
        note: reviewNote,
        modifiedStatement: pendingAction === 'modified' ? editedStatement : undefined,
        modifiedProbableCause: pendingAction === 'modified' ? editedProbableCause : undefined,
      });
      setHypothesis(updated);
      setPendingAction(null);
      setIsEditingStatement(false);
      setReviewNote('');
      pushToast({
        title: `Hypothesis marked as ${HYPOTHESIS_STATUS_META[pendingAction].label}`,
        description: 'Officer review feedback recorded in demo state.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Review update failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Loading root-cause evidence..." />;
  if (error || !hypothesis) {
    return (
      <div className="space-y-4">
        <Link to="/root-causes">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Root-Cause Intelligence
          </Button>
        </Link>
        <ErrorState message={error ?? 'Hypothesis not found.'} />
      </div>
    );
  }

  const statusMeta = HYPOTHESIS_STATUS_META[hypothesis.reviewStatus];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${hypothesis.code}: ${hypothesis.title}`}
        subtitle={`${hypothesis.departmentName} • ${hypothesis.category} • Generated ${formatDateTime(hypothesis.generatedAt)}`}
        breadcrumbs={[
          { label: 'Complaint Intelligence' },
          { label: 'Root-Cause Intelligence', to: '/root-causes' },
          { label: hypothesis.code },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to={`/clusters/${hypothesis.clusterId}`}>
              <Button variant="outline" size="sm" leftIcon={<Network className="h-3.5 w-3.5" />}>
                Cluster {hypothesis.clusterCode}
              </Button>
            </Link>
            <Link to={`/geographic?locality=${encodeURIComponent(hypothesis.affectedLocalities[0] ?? '')}`}>
              <Button variant="outline" size="sm" leftIcon={<MapPin className="h-3.5 w-3.5" />}>
                Map Context
              </Button>
            </Link>
          </div>
        }
      />

      {/* Epistemic Distinction Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          <Badge tone="neutral">AI-Generated Hypothesis</Badge>
          {hypothesis.verifiedFindingNote && (
            <Badge tone="success" icon={<ShieldCheck className="h-3 w-3" />}>
              Officer Verification Recorded
            </Badge>
          )}
        </div>
        <div className="text-xs text-slate-600">
          Evidence Strength: <strong className="capitalize">{hypothesis.evidenceStrength}</strong> •{' '}
          Confidence:{' '}
          <strong>
            {hypothesis.confidenceScore !== null
              ? formatScorePercent(hypothesis.confidenceScore)
              : 'Insufficient data'}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Hypothesis Narrative & Evidence Drill-down */}
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-md border border-slate-200 bg-white p-4 space-y-4">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                AI-Generated Hypothesis Statement (Unverified Until Officer Review)
              </h2>
              <p className="mt-1.5 text-sm text-slate-900 leading-relaxed">
                {hypothesis.hypothesisStatement}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Probable Underlying Cause
              </h3>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {hypothesis.probableCause}
              </p>
            </div>

            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Why this hypothesis was generated</p>
              <p className="mt-1 leading-relaxed">{hypothesis.aiExplanation}</p>
            </div>

            {hypothesis.verifiedFindingNote && (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                <p className="font-semibold">
                  Officer Verified Finding ({hypothesis.reviewedBy} •{' '}
                  {formatDateTime(hypothesis.reviewedAt)})
                </p>
                <p className="mt-1">{hypothesis.verifiedFindingNote}</p>
              </div>
            )}

            {hypothesis.confidenceScore === null && (
              <InsufficientDataBanner
                title="Limited Evidence Confidence"
                message="Confidence score is omitted because supporting complaint volume or telemetry correlation is still below backend reliability thresholds."
              />
            )}
          </section>

          {/* Evidence Drill-down: Supporting Complaints */}
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Supporting Complaint Evidence ({supportingComplaints.length})
              </h2>
              <span className="text-xs text-slate-500">
                Localities: {hypothesis.affectedLocalities.join(', ')}
              </span>
            </div>

            <div className="space-y-2.5">
              {supportingComplaints.map((c) => {
                const cMeta = COMPLAINT_STATUS_META[c.status];
                return (
                  <div
                    key={c.id}
                    className="rounded border border-slate-200 p-3 text-xs hover:bg-slate-50"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-blue-900">
                          {c.referenceCode}
                        </span>
                        <Badge tone={cMeta.tone}>{cMeta.label}</Badge>
                        <Badge tone="neutral">{LANGUAGE_LABELS[c.language]}</Badge>
                      </div>
                      <Link
                        to={`/complaints/${c.id}`}
                        className="font-medium text-blue-800 hover:underline"
                      >
                        Inspect complaint →
                      </Link>
                    </div>
                    <p
                      lang={c.language === 'hi' ? 'hi' : 'en'}
                      className="mt-1.5 font-semibold text-slate-900 font-multilingual"
                    >
                      {c.title}
                    </p>
                    <p
                      lang={c.language === 'hi' ? 'hi' : 'en'}
                      className="mt-0.5 text-slate-600 font-multilingual"
                    >
                      {c.description}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {c.locality} ({c.ward}) • Submitted {formatDateTime(c.submittedAt)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Officer Review Controls, Audit Notes & Linked Recommendations */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-md border border-slate-200 bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Officer Review & Verification</h2>
            {canReview ? (
              <>
                <p className="text-xs text-slate-600">
                  Accept, modify, or reject this AI-generated hypothesis based on field inspection
                  and supporting complaint records.
                </p>

                {isEditingStatement && (
                  <div className="space-y-3 rounded border border-blue-200 bg-blue-50/40 p-3">
                    <Textarea
                      label="Modified Hypothesis Statement"
                      value={editedStatement}
                      onChange={(e) => setEditedStatement(e.target.value)}
                    />
                    <Textarea
                      label="Modified Probable Cause"
                      value={editedProbableCause}
                      onChange={(e) => setEditedProbableCause(e.target.value)}
                    />
                  </div>
                )}

                <Textarea
                  label="Officer Review Notes"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Record field verification observations or reason for decision..."
                />

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => setPendingAction('accepted')}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      if (!isEditingStatement) {
                        setIsEditingStatement(true);
                      } else {
                        setPendingAction('modified');
                      }
                    }}
                  >
                    {isEditingStatement ? 'Save Modified' : 'Modify'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                    onClick={() => setPendingAction('rejected')}
                  >
                    Reject
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-600">
                Your role has read-only access to review hypothesis evidence and track verification
                status.
              </p>
            )}

            {/* Review History */}
            <div className="border-t border-slate-200 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Review Log ({hypothesis.reviewNotes.length})
              </h3>
              {hypothesis.reviewNotes.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">No officer reviews recorded yet.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {hypothesis.reviewNotes.map((n) => (
                    <div key={n.id} className="rounded border border-slate-200 bg-slate-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{n.authorName}</span>
                        <Badge tone={HYPOTHESIS_STATUS_META[n.action].tone}>
                          {n.action}
                        </Badge>
                      </div>
                      <p className="mt-1 text-slate-700">{n.note}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {formatDateTime(n.timestamp)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Linked Recommendations */}
          <section className="rounded-md border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Preventive Recommendations
              </h2>
              <Link to="/recommendations" className="text-xs font-medium text-blue-800 hover:underline">
                View all →
              </Link>
            </div>
            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-500">
                No AI preventive recommendation generated for this hypothesis yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recommendations.map((rec) => (
                  <div key={rec.id} className="rounded border border-slate-200 p-3 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-blue-900">
                      <Lightbulb className="h-3.5 w-3.5" />
                      {rec.code}
                    </div>
                    <p className="font-semibold text-slate-900">{rec.title}</p>
                    <p className="text-slate-600">{rec.suggestedAction}</p>
                    <Link
                      to="/recommendations"
                      className="inline-block font-medium text-blue-800 hover:underline"
                    >
                      Review & Convert to Intervention →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmReviewAction}
        isLoading={submitting}
        title={`Confirm Hypothesis ${pendingAction === 'rejected' ? 'Rejection' : 'Review'}`}
        description={`Are you sure you want to mark hypothesis ${hypothesis.code} as "${
          pendingAction ? HYPOTHESIS_STATUS_META[pendingAction].label : ''
        }"?`}
        confirmLabel="Confirm Decision"
        confirmVariant={pendingAction === 'rejected' ? 'danger' : 'primary'}
      />
    </div>
  );
}
