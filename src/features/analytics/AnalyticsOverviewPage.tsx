import { useEffect, useState } from 'react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import { apiService } from '@/services/api';
import type { AnalyticsOverviewData, Department, TrendPoint } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import {
  ComplaintTrendChart,
  DepartmentBarChart,
  SimpleDistributionChart,
} from '@/components/charts/AnalyticsCharts';

export function AnalyticsOverviewPage() {
  const { user } = useAuth();
  const lockedDept = getEffectiveDepartmentScope(user);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentId, setDepartmentId] = useState(lockedDept ?? '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [overview, setOverview] = useState<AnalyticsOverviewData | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiService.getDepartments().then(setDepartments).catch(() => {});
  }, []);

  const loadAnalytics = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    const params = {
      departmentId: lockedDept ?? (departmentId || undefined),
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    };
    Promise.all([
      apiService.getAnalyticsOverview(params, signal),
      apiService.getAnalyticsTrends(params, signal),
    ])
      .then(([ov, tr]) => {
        setOverview(ov);
        setTrends(tr);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load analytics.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadAnalytics(controller.signal);
    return () => controller.abort();
  }, [lockedDept, departmentId, dateFrom, dateTo]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics Overview"
        subtitle="Volume, department, category, language, status, and repeat-issue distributions across Indore grievance records."
        breadcrumbs={[{ label: 'Analytics' }, { label: 'Analytics Overview' }]}
      />

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-md border border-slate-200 bg-white p-4 sm:grid-cols-4 items-end">
        <Select
          label="Department"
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
        <Input
          label="From Date"
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
        <Button
          variant="outline"
          onClick={() => {
            setDepartmentId(lockedDept ?? '');
            setDateFrom('');
            setDateTo('');
          }}
        >
          Reset Filters
        </Button>
      </div>

      {loading ? (
        <LoadingState label="Generating analytics visualizations..." />
      ) : error || !overview ? (
        <ErrorState message={error ?? 'Analytics unavailable.'} onRetry={() => loadAnalytics()} />
      ) : (
        <div className="space-y-5">
          {/* Summary Totals */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Complaints in Scope</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {overview.totalComplaints}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Repeat Indicators</p>
              <p className="mt-1 text-2xl font-semibold text-amber-700">
                {overview.repeatIssueCount}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Active Semantic Clusters</p>
              <p className="mt-1 text-2xl font-semibold text-blue-900">
                {overview.activeClusterCount}
              </p>
            </div>
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Active Interventions</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-700">
                {overview.activeInterventionsCount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                Complaint Volume & Repeat Trend Over Time
              </h2>
              <ComplaintTrendChart data={trends} />
            </section>

            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                Department Distribution
              </h2>
              <DepartmentBarChart data={overview.departmentDistribution} />
            </section>

            <section className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                Category Distribution
              </h2>
              <SimpleDistributionChart
                data={overview.categoryDistribution}
                nameKey="category"
                valueKey="count"
                color="#1e40af"
              />
            </section>

            <section className="rounded-md border border-slate-200 bg-white p-4 space-y-5">
              <div>
                <h2 className="mb-2 text-sm font-semibold text-slate-900">
                  Multilingual Intake Distribution
                </h2>
                <SimpleDistributionChart
                  data={overview.languageDistribution}
                  nameKey="label"
                  valueKey="count"
                  color="#0369a1"
                  height={140}
                />
              </div>
              <div className="border-t border-slate-200 pt-3">
                <h2 className="mb-2 text-sm font-semibold text-slate-900">
                  Status Distribution
                </h2>
                <SimpleDistributionChart
                  data={overview.statusDistribution}
                  nameKey="label"
                  valueKey="count"
                  color="#475569"
                  height={160}
                />
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
