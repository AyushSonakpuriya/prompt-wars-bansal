import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  Lightbulb,
  MapPin,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { useToast } from '@/app/providers/ToastContext';
import { getEffectiveDepartmentScope, hasPermission, PERMISSIONS } from '@/app/permissions/permissions';
import { RECOMMENDATION_STATUS_META } from '@/constants/status';
import { apiService } from '@/services/api';
import type { Recommendation, RecommendationStatus } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { formatDate } from '@/utils/formatters';

export function RecommendationsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const deptScope = getEffectiveDepartmentScope(user);
  const canReview = hasPermission(user, PERMISSIONS.REVIEW_RECOMMENDATION);
  const canManageIntervention = hasPermission(user, PERMISSIONS.MANAGE_INTERVENTION);

  const [items, setItems] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<RecommendationStatus | ''>('');
  const [convertTarget, setConvertTarget] = useState<Recommendation | null>(null);

  const loadRecommendations = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getRecommendations(deptScope, signal)
      .then(setItems)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load recommendations.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadRecommendations(controller.signal);
    return () => controller.abort();
  }, [deptScope]);

  const handleReview = async (rec: Recommendation, status: 'approved' | 'rejected') => {
    try {
      const updated = await apiService.reviewRecommendation(rec.id, {
        status,
        reviewNote:
          status === 'approved'
            ? 'Approved by officer for preventive intervention planning.'
            : 'Rejected after operational feasibility review.',
      });
      setItems((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      pushToast({
        title: `Recommendation ${rec.code} ${status}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update recommendation.',
        variant: 'error',
      });
    }
  };

  const filtered = items.filter((r) => (statusFilter ? r.status === statusFilter : true));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Preventive Recommendations"
        subtitle="AI-suggested preventive actions grounded in root-cause hypotheses. Officers review and convert approved items into tracked interventions."
        breadcrumbs={[{ label: 'Prevention & Action' }, { label: 'Recommendations' }]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-4 py-3">
        <p className="text-xs text-slate-600">
          AI recommendations require explicit officer review before becoming formal departmental
          interventions.
        </p>
        <div className="w-56">
          <Select
            aria-label="Filter recommendations by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as RecommendationStatus | '')}
          >
            <option value="">All Statuses</option>
            <option value="pending_review">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="converted_to_intervention">Intervention Created</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading AI preventive recommendations..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadRecommendations()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No recommendations found"
          description="No AI preventive recommendations match the active filter or department scope."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((rec) => {
            const meta = RECOMMENDATION_STATUS_META[rec.status];
            return (
              <div
                key={rec.id}
                className="rounded-md border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-blue-900">
                        <Lightbulb className="h-3.5 w-3.5" />
                        {rec.code}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Badge tone="neutral">AI Recommendation</Badge>
                      <Badge tone="info">{rec.departmentName}</Badge>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">{rec.title}</h2>
                  </div>
                  <span className="text-xs text-slate-500">
                    Generated {formatDate(rec.createdAt)}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded border border-slate-200 bg-slate-50 p-3.5 text-xs md:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-800">Suggested Preventive Action</p>
                    <p className="mt-1 text-slate-700 leading-relaxed">{rec.suggestedAction}</p>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="font-semibold text-slate-800">Supporting Rationale</p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{rec.rationale}</p>
                    </div>
                    {rec.expectedOutcome && (
                      <div>
                        <p className="font-semibold text-slate-800">Expected Outcome (Estimate)</p>
                        <p className="mt-0.5 text-slate-600">{rec.expectedOutcome}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                  <div className="flex flex-wrap items-center gap-4 text-slate-600">
                    <Link
                      to={`/root-causes/${rec.hypothesisId}`}
                      className="inline-flex items-center gap-1 font-medium text-blue-800 hover:underline"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      Evidence: {rec.hypothesisTitle} ({rec.supportingComplaintCount} complaints)
                    </Link>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {rec.affectedLocality}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canReview && rec.status === 'pending_review' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />}
                          onClick={() => handleReview(rec, 'approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<XCircle className="h-3.5 w-3.5 text-red-700" />}
                          onClick={() => handleReview(rec, 'rejected')}
                        >
                          Reject
                        </Button>
                      </>
                    )}

                    {rec.linkedInterventionId ? (
                      <Link to={`/interventions/${rec.linkedInterventionId}`}>
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<ClipboardCheck className="h-3.5 w-3.5" />}
                        >
                          Open Linked Intervention
                        </Button>
                      </Link>
                    ) : (
                      canManageIntervention &&
                      rec.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<ClipboardCheck className="h-3.5 w-3.5" />}
                          onClick={() => setConvertTarget(rec)}
                        >
                          Create Intervention
                        </Button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {convertTarget && (
        <ConvertToInterventionModal
          recommendation={convertTarget}
          defaultOfficer={user?.name ?? ''}
          onClose={() => setConvertTarget(null)}
          onCreated={(interventionId) => {
            setConvertTarget(null);
            pushToast({
              title: 'Preventive intervention created',
              description: 'Linked to AI recommendation and root-cause hypothesis.',
              variant: 'success',
            });
            navigate(`/interventions/${interventionId}`);
          }}
        />
      )}
    </div>
  );
}

function ConvertToInterventionModal({
  recommendation,
  defaultOfficer,
  onClose,
  onCreated,
}: {
  recommendation: Recommendation;
  defaultOfficer: string;
  onClose: () => void;
  onCreated: (interventionId: string) => void;
}) {
  const [title, setTitle] = useState(recommendation.title);
  const [description, setDescription] = useState(recommendation.suggestedAction);
  const [location, setLocation] = useState(recommendation.affectedLocality);
  const [responsibleOfficer, setResponsibleOfficer] = useState(defaultOfficer);
  const [startDate, setStartDate] = useState('2026-12-01');
  const [targetCompletionDate, setTargetCompletionDate] = useState('2026-12-12');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !description.trim() || !responsibleOfficer.trim()) {
      setError('Title, action description, and responsible officer are required.');
      return;
    }
    if (targetCompletionDate < startDate) {
      setError('Target completion date must be on or after the start date.');
      return;
    }
    setSubmitting(true);
    try {
      const hyp = await apiService.getHypothesisById(recommendation.hypothesisId);
      const created = await apiService.createIntervention({
        title,
        description,
        departmentId: recommendation.departmentId,
        hypothesisId: recommendation.hypothesisId,
        recommendationId: recommendation.id,
        location,
        responsibleOfficer,
        startDate,
        targetCompletionDate,
        relatedComplaintIds: hyp.supportingComplaintIds,
      });
      onCreated(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create intervention.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Create Preventive Intervention from Recommendation"
      subtitle={`Source: ${recommendation.code} • ${recommendation.departmentName}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="convert-int-form" variant="primary" isLoading={submitting}>
            Create Intervention
          </Button>
        </>
      }
    >
      <form id="convert-int-form" onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <Input label="Intervention Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea
          label="Action Plan Description"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label="Target Location" required value={location} onChange={(e) => setLocation(e.target.value)} />
          <Input
            label="Responsible Officer"
            required
            value={responsibleOfficer}
            onChange={(e) => setResponsibleOfficer(e.target.value)}
          />
          <Input
            label="Start Date"
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="Target Completion Date"
            type="date"
            required
            value={targetCompletionDate}
            onChange={(e) => setTargetCompletionDate(e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
