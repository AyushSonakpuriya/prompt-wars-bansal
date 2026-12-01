import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, GitBranch, Info, MapPin } from 'lucide-react';
import { apiService } from '@/services/api';
import { COMPLAINT_STATUS_META, LANGUAGE_LABELS } from '@/constants/status';
import type { Complaint, ComplaintCluster } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { formatDateTime, formatScorePercent } from '@/utils/formatters';

export function ClusterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<{ cluster: ComplaintCluster; complaints: Complaint[] } | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiService
      .getClusterById(id, controller.signal)
      .then(setData)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load cluster details.');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id]);

  if (loading) return <LoadingState label="Loading complaint DNA cluster..." />;
  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link to="/clusters">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
            Back to Clusters
          </Button>
        </Link>
        <ErrorState message={error ?? 'Cluster not found.'} />
      </div>
    );
  }

  const { cluster, complaints } = data;
  const semanticMembers = complaints.filter((c) => !c.isExactDuplicate);
  const exactDuplicates = complaints.filter((c) => c.isExactDuplicate);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${cluster.code}: ${cluster.title}`}
        subtitle={`${cluster.departmentName} • ${cluster.category}`}
        breadcrumbs={[
          { label: 'Complaint Intelligence' },
          { label: 'Complaint Clusters', to: '/clusters' },
          { label: cluster.code },
        ]}
        actions={
          <div className="flex flex-wrap gap-2">
            {cluster.hotspotId && (
              <Link to={`/geographic?hotspotId=${cluster.hotspotId}`}>
                <Button variant="outline" size="sm" leftIcon={<MapPin className="h-3.5 w-3.5" />}>
                  View Hotspot on Map
                </Button>
              </Link>
            )}
            {cluster.relatedHypothesisId && (
              <Link to={`/root-causes/${cluster.relatedHypothesisId}`}>
                <Button variant="primary" size="sm" leftIcon={<GitBranch className="h-3.5 w-3.5" />}>
                  Investigate Root-Cause Hypothesis
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* Cluster Overview Summary */}
      <div className="grid grid-cols-1 gap-4 rounded-md border border-slate-200 bg-white p-4 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Cluster Summary
          </p>
          <p className="mt-1 text-sm text-slate-800 leading-relaxed">{cluster.summary}</p>
        </div>
        <div className="text-xs space-y-1.5">
          <p className="font-semibold uppercase tracking-wide text-slate-500">Composition</p>
          <p>
            Total clustered complaints: <strong>{cluster.complaintCount}</strong>
          </p>
          <p>
            Unique semantic reports: <strong>{semanticMembers.length}</strong>
          </p>
          <p>
            Exact duplicate submissions: <strong>{exactDuplicates.length}</strong>
          </p>
          <p>
            Cohesion score: <strong>{formatScorePercent(cluster.cohesionScore)}</strong>
          </p>
        </div>
        <div className="text-xs space-y-1.5">
          <p className="font-semibold uppercase tracking-wide text-slate-500">
            Languages & Geography
          </p>
          <p>Localities: {cluster.localities.join(', ')}</p>
          <p>Hindi (हिन्दी): {cluster.languageDistribution.hi}</p>
          <p>English: {cluster.languageDistribution.en}</p>
          <p>Hinglish: {cluster.languageDistribution.hinglish}</p>
        </div>
      </div>

      {/* Explicit Semantic Membership vs Exact Duplicate Distinction */}
      <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" />
        <p>
          <strong>Semantic Cluster vs Exact Duplicate:</strong> Semantic cluster members describe
          the same underlying failure across different languages (Hindi, English, Hinglish) or
          wordings, whereas exact duplicates represent near-identical repeat filings of the same
          incident.
        </p>
      </div>

      {/* Member Complaints List */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Grouped Member Complaints ({complaints.length})
        </h2>
        {complaints.map((cmp) => {
          const statusMeta = COMPLAINT_STATUS_META[cmp.status];
          return (
            <div
              key={cmp.id}
              className="rounded-md border border-slate-200 bg-white p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-blue-900">
                    {cmp.referenceCode}
                  </span>
                  <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  <Badge tone="neutral">{LANGUAGE_LABELS[cmp.language]}</Badge>
                  <Badge tone={cmp.isExactDuplicate ? 'danger' : 'info'}>
                    {cmp.isExactDuplicate ? 'Exact Duplicate' : 'Semantic Cluster Member'}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <span>
                    Similarity:{' '}
                    <strong className="text-slate-900">
                      {formatScorePercent(cmp.similarityScore)}
                    </strong>
                  </span>
                  <Link
                    to={`/complaints/${cmp.id}`}
                    className="font-semibold text-blue-800 hover:underline"
                  >
                    Open Complaint →
                  </Link>
                </div>
              </div>

              <h3
                lang={cmp.language === 'hi' ? 'hi' : 'en'}
                className="mt-2 text-sm font-semibold text-slate-900 font-multilingual"
              >
                {cmp.title}
              </h3>
              <p
                lang={cmp.language === 'hi' ? 'hi' : 'en'}
                className="mt-1 text-slate-700 leading-relaxed font-multilingual"
              >
                {cmp.description}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
                <span>
                  {cmp.locality} ({cmp.ward})
                </span>
                <span>Submitted {formatDateTime(cmp.submittedAt)}</span>
                <span>Channel: {cmp.channel}</span>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
