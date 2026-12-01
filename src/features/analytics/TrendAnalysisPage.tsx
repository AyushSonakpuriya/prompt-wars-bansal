import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import { apiService } from '@/services/api';
import type { ComplaintCluster, Department, TrendPoint } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { ComplaintTrendChart } from '@/components/charts/AnalyticsCharts';

export function TrendAnalysisPage() {
  const { user } = useAuth();
  const lockedDept = getEffectiveDepartmentScope(user);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState(lockedDept ?? '');
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [clusters, setClusters] = useState<ComplaintCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiService.getDepartments().then(setDepartments).catch(() => {});
  }, []);

  const loadTrends = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    const activeDept = lockedDept ?? (departmentId || undefined);
    Promise.all([
      apiService.getAnalyticsTrends({ departmentId: activeDept }, signal),
      apiService.getClusters(activeDept, signal),
    ])
      .then(([tr, cl]) => {
        setTrends(tr);
        setClusters(cl);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load trend analysis.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadTrends(controller.signal);
    return () => controller.abort();
  }, [lockedDept, departmentId]);

  const anomalySpikes = trends.filter((t) => t.isAnomalySpike);
  const risingClusters = clusters.filter((c) => c.trendDirection === 'rising');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trend Analysis & Emerging Spikes"
        subtitle="Historical complaint volume trajectories, rising semantic clusters, and backend-flagged statistical spikes."
        breadcrumbs={[{ label: 'Analytics' }, { label: 'Trend Analysis' }]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4">
        <div className="flex items-start gap-2 text-xs text-slate-600 max-w-2xl">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" />
          <p>
            Anomaly spike indicators reflect statistical or Isolation Forest flags returned by the
            backend service; the frontend never fabricates anomaly alerts client-side.
          </p>
        </div>
        <div className="w-64">
          <Select
            label="Filter Department"
            value={lockedDept ?? departmentId}
            disabled={Boolean(lockedDept)}
            onChange={(e) => setDepartmentId(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading trend analysis..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadTrends()} />
      ) : (
        <div className="space-y-5">
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Historical Complaint, Repeat-Indicator & Resolution Trajectory
            </h2>
            <ComplaintTrendChart data={trends} height={300} />
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Backend-flagged Spikes */}
            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                Backend-Flagged Unusual Spikes ({anomalySpikes.length})
              </h2>
              {anomalySpikes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No statistical complaint spikes flagged by the backend in this window.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {anomalySpikes.map((spike) => (
                    <div
                      key={spike.date}
                      className="rounded border border-amber-200 bg-amber-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-950">
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                          Spike Date: {spike.date}
                        </span>
                        <Badge tone="warning">
                          {spike.totalComplaints} total • {spike.repeatComplaints} repeat
                        </Badge>
                      </div>
                      <p className="mt-1 text-amber-900">
                        {spike.anomalyNote || 'Elevated complaint volume flagged by backend.'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Rising Clusters */}
            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                Emerging & Rising Complaint Clusters ({risingClusters.length})
              </h2>
              {risingClusters.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No rising clusters identified in the selected department scope.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {risingClusters.map((c) => (
                    <Link
                      key={c.id}
                      to={`/clusters/${c.id}`}
                      className="block rounded border border-slate-200 p-3 text-xs hover:border-blue-300"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-blue-900">{c.code}</span>
                        <Badge tone="danger">{c.complaintCount} complaints</Badge>
                      </div>
                      <p className="mt-1 font-semibold text-slate-900">{c.title}</p>
                      <p className="mt-0.5 text-slate-600">
                        {c.departmentName} • {c.localities.join(', ')}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
