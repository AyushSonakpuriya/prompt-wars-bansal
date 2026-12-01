import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { apiService } from '@/services/api';
import type { DepartmentPerformanceSummary } from '@/types/domain';
import { Badge } from '@/components/ui/Badge';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { DepartmentBarChart } from '@/components/charts/AnalyticsCharts';

export function DepartmentPerformancePage() {
  const [rows, setRows] = useState<DepartmentPerformanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPerf = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    apiService
      .getDepartmentPerformance(signal)
      .then(setRows)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load department performance.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadPerf(controller.signal);
    return () => controller.abort();
  }, []);

  const columns: TableColumn<DepartmentPerformanceSummary>[] = [
    {
      key: 'departmentName',
      header: 'Department',
      render: (r) => <span className="text-xs font-semibold text-slate-900">{r.departmentName}</span>,
    },
    {
      key: 'totalComplaints',
      header: 'Total Complaints',
      render: (r) => <span className="text-xs font-medium">{r.totalComplaints}</span>,
    },
    {
      key: 'recurringComplaints',
      header: 'Recurring Issues',
      render: (r) => (
        <Badge tone={r.recurringComplaints > 0 ? 'warning' : 'neutral'}>
          {r.recurringComplaints}
        </Badge>
      ),
    },
    {
      key: 'resolvedCount',
      header: 'Resolved',
      render: (r) => <span className="text-xs text-emerald-700 font-medium">{r.resolvedCount}</span>,
    },
    {
      key: 'reopenedCount',
      header: 'Reopened',
      render: (r) =>
        r.reopenedCount > 0 ? <Badge tone="danger">{r.reopenedCount}</Badge> : <span className="text-xs">0</span>,
    },
    {
      key: 'activeHypothesesCount',
      header: 'Active Hypotheses',
      render: (r) => <span className="text-xs">{r.activeHypothesesCount}</span>,
    },
    {
      key: 'interventions',
      header: 'Interventions (Done / Active)',
      render: (r) => (
        <span className="text-xs">
          {r.completedInterventionsCount} completed • {r.inProgressInterventionsCount} active
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      render: (r) => (
        <Link
          to={`/complaints?departmentId=${r.departmentId}`}
          className="text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap"
        >
          Inspect →
        </Link>
      ),
    },
  ];

  const chartData = rows.map((r) => ({
    departmentId: r.departmentId,
    departmentName: r.departmentName,
    total: r.totalComplaints,
    repeatCount: r.recurringComplaints,
    reopenedCount: r.reopenedCount,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Department Performance Comparison"
        subtitle="Cross-departmental overview of complaint volume, recurring issues, reopened cases, root causes, and preventive interventions."
        breadcrumbs={[{ label: 'Analytics' }, { label: 'Department Performance' }]}
      />

      <div className="flex items-start gap-2.5 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" />
        <p>
          <strong>Operational Oversight Only:</strong> Departmental comparisons highlight service
          areas needing engineering or resource interventions. Automated officer rankings or punitive
          scores are intentionally excluded.
        </p>
      </div>

      {loading ? (
        <LoadingState label="Loading department comparison..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadPerf()} />
      ) : (
        <div className="space-y-5">
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Comparative Volume, Repeat Indicators & Reopened Cases
            </h2>
            <DepartmentBarChart data={chartData} height={280} />
          </section>

          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.departmentId}
            emptyTitle="No department metrics available"
            emptyDescription="Department performance metrics will appear once complaints are ingested."
          />
        </div>
      )}
    </div>
  );
}
