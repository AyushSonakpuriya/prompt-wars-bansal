import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, GitBranch, MapPin, Network, RotateCcw } from 'lucide-react';
import { apiService } from '@/services/api';
import { COMPLAINT_STATUS_META, LANGUAGE_LABELS } from '@/constants/status';
import type {
  Complaint,
  ComplaintCluster,
  SimilarComplaintMatch,
} from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { InsufficientDataBanner, LoadingState } from '@/components/ui/States';
import { formatDateTime, formatScorePercent } from '@/utils/formatters';

export function ComplaintDetailContent({
  complaint,
  onSelectRelatedComplaint,
}: {
  complaint: Complaint;
  onSelectRelatedComplaint?: (complaint: Complaint) => void;
}) {
  const [activeTab, setActiveTab] = useState<'overview' | 'similarity' | 'timeline'>('overview');
  const [similarMatches, setSimilarMatches] = useState<SimilarComplaintMatch[]>([]);
  const [analysisPending, setAnalysisPending] = useState(false);
  const [pendingNote, setPendingNote] = useState<string | undefined>();
  const [loadingSimilar, setLoadingSimilar] = useState(false);
  const [cluster, setCluster] = useState<ComplaintCluster | null>(null);

  useEffect(() => {
    setActiveTab('overview');
    setLoadingSimilar(true);
    apiService
      .findSimilarComplaints({ complaintId: complaint.id })
      .then((res) => {
        setSimilarMatches(res.matches);
        setAnalysisPending(res.analysisPending);
        setPendingNote(res.note);
      })
      .catch(() => {
        setSimilarMatches([]);
      })
      .finally(() => setLoadingSimilar(false));

    if (complaint.clusterId) {
      apiService
        .getClusterById(complaint.clusterId)
        .then((res) => setCluster(res.cluster))
        .catch(() => setCluster(null));
    } else {
      setCluster(null);
    }
  }, [complaint.id, complaint.clusterId]);

  const statusMeta = COMPLAINT_STATUS_META[complaint.status];

  return (
    <div className="space-y-4">
      {/* Header Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold text-slate-900">
            {complaint.referenceCode}
          </span>
          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
          <Badge tone="neutral">{LANGUAGE_LABELS[complaint.language]}</Badge>
          {complaint.isRepeatIndicator && (
            <Badge tone="warning" icon={<RotateCcw className="h-3 w-3" />}>
              Repeat Indicator
            </Badge>
          )}
          {complaint.isExactDuplicate && (
            <Badge tone="danger">Exact Duplicate</Badge>
          )}
        </div>
        <Link
          to={`/complaints/${complaint.id}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-800 hover:underline"
        >
          Full page <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
        tabs={[
          { id: 'overview', label: 'Overview & Text' },
          {
            id: 'similarity',
            label: 'Semantic Links & Cluster',
            count: similarMatches.length,
          },
          {
            id: 'timeline',
            label: 'Resolution & Timeline',
            count: complaint.timeline.length,
          },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h3
              lang={complaint.language === 'hi' ? 'hi' : 'en'}
              className="text-base font-semibold text-slate-900 font-multilingual"
            >
              {complaint.title}
            </h3>
            <p
              lang={complaint.language === 'hi' ? 'hi' : 'en'}
              className="mt-2.5 text-sm leading-relaxed text-slate-700 font-multilingual whitespace-pre-line"
            >
              {complaint.description}
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Department</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{complaint.departmentName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Normalized Category</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{complaint.category}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Location</dt>
              <dd className="mt-0.5 flex items-center gap-1 font-medium text-slate-900">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {complaint.locality} ({complaint.ward})
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Coordinates (Simulated Demo)</dt>
              <dd className="mt-0.5 font-mono text-slate-700">
                {complaint.latitude.toFixed(4)}, {complaint.longitude.toFixed(4)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Submitted At</dt>
              <dd className="mt-0.5 text-slate-800">{formatDateTime(complaint.submittedAt)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Intake Channel & Priority</dt>
              <dd className="mt-0.5 text-slate-800 capitalize">
                {complaint.channel} • {complaint.priority} priority
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Backend Repeat-Risk Score</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {complaint.repeatRiskScore !== null ? (
                  formatScorePercent(complaint.repeatRiskScore)
                ) : (
                  <span className="text-slate-500 italic">Analysis pending</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Cluster Similarity Score</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {complaint.similarityScore !== null ? (
                  formatScorePercent(complaint.similarityScore)
                ) : (
                  <span className="text-slate-500 italic">Analysis pending</span>
                )}
              </dd>
            </div>
          </dl>

          {complaint.repeatRiskReason && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-semibold">Repeat-Risk Indicator Explanation</p>
              <p className="mt-1">{complaint.repeatRiskReason}</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'similarity' && (
        <div className="space-y-4">
          {cluster ? (
            <div className="rounded-md border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Network className="h-4 w-4 text-blue-800" />
                  <span className="font-mono text-xs font-semibold text-blue-900">
                    {cluster.code}
                  </span>
                  <span className="text-xs font-semibold text-slate-900">{cluster.title}</span>
                </div>
                <Link
                  to={`/clusters/${cluster.id}`}
                  className="text-xs font-medium text-blue-800 hover:underline"
                >
                  Open Cluster DNA →
                </Link>
              </div>
              <p className="mt-1.5 text-xs text-slate-700">{cluster.summary}</p>
              {cluster.relatedHypothesisId && (
                <div className="mt-2.5 pt-2.5 border-t border-blue-200/70">
                  <Link
                    to={`/root-causes/${cluster.relatedHypothesisId}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:underline"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    Investigate Linked Root-Cause Hypothesis →
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <InsufficientDataBanner
              title="Not Yet Clustered"
              message="This complaint is not currently assigned to a semantic cluster. Clustering runs via FastAPI + pgvector embeddings."
            />
          )}

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Semantically Similar Complaints (Hindi / English / Hinglish)
            </h4>
            {loadingSimilar ? (
              <LoadingState label="Checking semantic similarity links..." />
            ) : analysisPending ? (
              <InsufficientDataBanner
                title="Semantic Similarity Pending"
                message={
                  pendingNote ||
                  'Embedding similarity has not been computed for this record yet.'
                }
              />
            ) : similarMatches.length === 0 ? (
              <p className="rounded-md border border-slate-200 bg-white p-4 text-xs text-slate-500">
                No semantically similar complaints identified for this record.
              </p>
            ) : (
              <div className="space-y-2.5">
                {similarMatches.map(({ complaint: peer, similarityScore, matchType }) => (
                  <div
                    key={peer.id}
                    className="rounded-md border border-slate-200 bg-white p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {peer.referenceCode}
                        </span>
                        <Badge tone="neutral">{LANGUAGE_LABELS[peer.language]}</Badge>
                        <Badge
                          tone={matchType === 'exact_duplicate' ? 'danger' : 'info'}
                        >
                          {matchType === 'exact_duplicate'
                            ? 'Exact Duplicate'
                            : 'Semantic Cluster Member'}
                        </Badge>
                      </div>
                      <span className="font-medium text-slate-700">
                        Similarity:{' '}
                        {similarityScore !== null
                          ? formatScorePercent(similarityScore)
                          : 'Pending'}
                      </span>
                    </div>
                    <p
                      lang={peer.language === 'hi' ? 'hi' : 'en'}
                      className="mt-1.5 font-medium text-slate-900 font-multilingual"
                    >
                      {peer.title}
                    </p>
                    <p
                      lang={peer.language === 'hi' ? 'hi' : 'en'}
                      className="mt-1 text-slate-600 font-multilingual"
                    >
                      {peer.description}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {peer.locality} • {formatDateTime(peer.submittedAt)}
                      </span>
                      {onSelectRelatedComplaint ? (
                        <button
                          type="button"
                          onClick={() => onSelectRelatedComplaint(peer)}
                          className="font-medium text-blue-800 hover:underline cursor-pointer"
                        >
                          Inspect complaint →
                        </button>
                      ) : (
                        <Link
                          to={`/complaints/${peer.id}`}
                          className="font-medium text-blue-800 hover:underline"
                        >
                          Inspect complaint →
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'timeline' && (
        <div className="space-y-4">
          {complaint.resolutionHistory.length > 0 && (
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Resolution & Reopening History
              </h4>
              <div className="mt-3 space-y-3">
                {complaint.resolutionHistory.map((res, idx) => (
                  <div
                    key={idx}
                    className="rounded border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        Resolved by {res.resolvedByOfficer}
                      </span>
                      <span className="text-slate-500">{formatDateTime(res.resolvedAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{res.resolutionSummary}</p>
                    {res.wasReopened && (
                      <div className="mt-2 rounded border border-red-200 bg-red-50 p-2 text-red-900">
                        <strong>Reopened {formatDateTime(res.reopenedAt)}:</strong>{' '}
                        {res.reopenReason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Event Timeline
            </h4>
            <ol className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
              {complaint.timeline.map((evt) => (
                <li key={evt.id} className="relative text-xs">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-800" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{evt.title}</span>
                    <span className="text-[11px] text-slate-500">
                      {formatDateTime(evt.timestamp)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-600">{evt.description}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Actor: {evt.actor}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
