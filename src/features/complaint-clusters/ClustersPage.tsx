import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, MapPin, Network, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import { apiService } from '@/services/api';
import type { ComplaintCluster } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { formatDate, formatScorePercent } from '@/utils/formatters';

export function ClustersPage() {
  const { user } = useAuth();
  const deptScope = getEffectiveDepartmentScope(user);

  const [clusters, setClusters] = useState<ComplaintCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [trendFilter, setTrendFilter] = useState('');

  const loadClusters = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getClusters(deptScope, signal)
      .then(setClusters)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load complaint clusters.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadClusters(controller.signal);
    return () => controller.abort();
  }, [deptScope]);

  const filtered = clusters.filter((c) => {
    if (trendFilter && c.trendDirection !== trendFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.localities.some((l) => l.toLowerCase().includes(q)) ||
        c.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Complaint Clusters / Complaint DNA"
        subtitle="Cross-lingual semantic clusters grouping Hindi, English, and Hinglish grievances that describe the same underlying issue."
        breadcrumbs={[{ label: 'Complaint Intelligence' }, { label: 'Complaint Clusters' }]}
      />

      <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Input
            label="Filter Clusters"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by cluster ID, locality, category, or summary..."
          />
        </div>
        <Select
          label="Cluster Trend"
          value={trendFilter}
          onChange={(e) => setTrendFilter(e.target.value)}
        >
          <option value="">All Trends</option>
          <option value="rising">Rising</option>
          <option value="stable">Stable</option>
          <option value="declining">Declining</option>
        </Select>
      </div>

      {loading ? (
        <LoadingState label="Loading semantic complaint clusters..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadClusters()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No complaint clusters found"
          description="No semantic clusters match the active department scope or search criteria."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((cluster) => (
            <div
              key={cluster.id}
              className="rounded-md border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-blue-900">
                      <Network className="h-3.5 w-3.5" />
                      {cluster.code}
                    </span>
                    <Badge tone="neutral">{cluster.departmentName}</Badge>
                    <Badge tone="info">{cluster.category}</Badge>
                    <Badge
                      tone={
                        cluster.trendDirection === 'rising'
                          ? 'danger'
                          : cluster.trendDirection === 'declining'
                            ? 'success'
                            : 'neutral'
                      }
                      icon={
                        cluster.trendDirection === 'rising' ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : cluster.trendDirection === 'declining' ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )
                      }
                    >
                      {cluster.trendDirection}
                    </Badge>
                  </div>

                  <Link
                    to={`/clusters/${cluster.id}`}
                    className="mt-2 block text-base font-semibold text-slate-900 hover:text-blue-800"
                  >
                    {cluster.title}
                  </Link>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{cluster.summary}</p>
                </div>

                <div className="flex flex-col items-end gap-1.5 text-right shrink-0">
                  <div className="rounded border border-slate-200 bg-slate-50 px-3 py-1.5">
                    <p className="text-lg font-semibold text-slate-900 leading-none">
                      {cluster.complaintCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      linked ({cluster.exactDuplicateCount} exact dup.)
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Cohesion:{' '}
                    <strong className="text-slate-800">
                      {formatScorePercent(cluster.cohesionScore)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {cluster.localities.join(', ')}
                  </span>
                  <span>
                    Range: {formatDate(cluster.firstReportedAt)} –{' '}
                    {formatDate(cluster.lastReportedAt)}
                  </span>
                  <span>
                    Languages: HI ({cluster.languageDistribution.hi}) • EN (
                    {cluster.languageDistribution.en}) • Hinglish (
                    {cluster.languageDistribution.hinglish})
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {cluster.relatedHypothesisId && (
                    <Link
                      to={`/root-causes/${cluster.relatedHypothesisId}`}
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-800"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      View Hypothesis
                    </Link>
                  )}
                  <Link
                    to={`/clusters/${cluster.id}`}
                    className="font-semibold text-blue-800 hover:underline"
                  >
                    Inspect Cluster →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
