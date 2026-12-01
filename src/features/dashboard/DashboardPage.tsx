import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileSearch,
  GitBranch,
  MapPin,
  Network,
  RotateCcw,
  Users,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { getEffectiveDepartmentScope, hasPermission, PERMISSIONS } from '@/app/permissions/permissions';
import { apiService } from '@/services/api';
import type {
  AnalyticsOverviewData,
  AuditLogEntry,
  ComplaintCluster,
  Department,
  GeographicHotspot,
  Intervention,
  RootCauseHypothesis,
  SystemSettingsState,
  TrendPoint,
  User,
} from '@/types/domain';
import { PageHeader } from '@/components/ui/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { ComplaintTrendChart, DepartmentBarChart } from '@/components/charts/AnalyticsCharts';
import { HYPOTHESIS_STATUS_META, INTERVENTION_STATUS_META } from '@/constants/status';
import { formatDateTime } from '@/utils/formatters';

interface MetricTileProps {
  label: string;
  value: string | number;
  subtext: string;
  to: string;
  icon: React.ReactNode;
  accentTone?: 'default' | 'warning' | 'danger' | 'success';
}

function MetricTile({
  label,
  value,
  subtext,
  to,
  icon,
  accentTone = 'default',
}: MetricTileProps) {
  const borderClass =
    accentTone === 'danger'
      ? 'border-l-4 border-l-red-600'
      : accentTone === 'warning'
        ? 'border-l-4 border-l-amber-500'
        : accentTone === 'success'
          ? 'border-l-4 border-l-emerald-600'
          : 'border-l-4 border-l-blue-800';

  return (
    <Link
      to={to}
      className={`group flex flex-col justify-between rounded-md border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/20 ${borderClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">{label}</span>
        <span className="text-slate-400 group-hover:text-blue-800">{icon}</span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-slate-900">{value}</span>
        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-800 opacity-85 group-hover:opacity-100">
          Inspect <ArrowRight className="h-3 w-3" />
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{subtext}</p>
    </Link>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const deptScope = getEffectiveDepartmentScope(user);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AnalyticsOverviewData | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [clusters, setClusters] = useState<ComplaintCluster[]>([]);
  const [hypotheses, setHypotheses] = useState<RootCauseHypothesis[]>([]);
  const [hotspots, setHotspots] = useState<GeographicHotspot[]>([]);
  const [interventions, setInterventions] = useState<Intervention[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<SystemSettingsState | null>(null);

  const loadDashboard = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    const isAdmin = user?.role === 'system_admin';
    Promise.all([
      apiService.getAnalyticsOverview({ departmentId: deptScope }, signal),
      apiService.getAnalyticsTrends({ departmentId: deptScope }, signal),
      apiService.getClusters(deptScope, signal),
      apiService.getHypotheses(deptScope, signal),
      apiService.getHotspots({ departmentId: deptScope }, signal),
      apiService.getInterventions(deptScope, signal),
      apiService.getDepartments(signal),
      isAdmin ? apiService.getUsers(signal) : Promise.resolve([]),
      isAdmin ? apiService.getAuditLogs(signal) : Promise.resolve([]),
      isAdmin ? apiService.getSettings(signal) : Promise.resolve(null),
    ])
      .then(([ov, tr, cl, hy, hs, iv, depts, usrs, logs, cfg]) => {
        setOverview(ov);
        setTrends(tr);
        setClusters(cl);
        setHypotheses(hy);
        setHotspots(hs);
        setInterventions(iv);
        setDepartments(depts);
        setUsers(usrs);
        setAuditLogs(logs);
        setSettings(cfg);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [deptScope, user?.role]);

  if (loading) return <LoadingState label="Loading operational intelligence..." />;
  if (error || !overview) {
    return (
      <ErrorState
        message={error ?? 'Dashboard data unavailable.'}
        onRetry={() => loadDashboard()}
      />
    );
  }

  const isAdmin = user?.role === 'system_admin';
  const isOfficer = user?.role === 'department_officer';
  const isAnalyst = user?.role === 'analyst';

  const subtitle = isOfficer
    ? `Department workspace for ${user?.departmentName ?? 'Assigned Department'} — prioritize recurring clusters, hypotheses, and preventive actions.`
    : isAnalyst
      ? 'Cross-department monitoring of grievance clusters, trend spikes, repeat-risk patterns, and intervention outcomes.'
      : 'System-wide platform oversight across departments, active users, intelligence processing, and preventive interventions.';

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isOfficer
            ? 'Department Operational Dashboard'
            : isAnalyst
              ? 'Cross-Department Analytics Dashboard'
              : 'System Administration Overview'
        }
        subtitle={subtitle}
        breadcrumbs={[{ label: 'Overview' }, { label: 'Dashboard' }]}
      />

      {/* Role-prioritized KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label={isOfficer ? 'Department Complaints' : 'Total Complaints'}
          value={overview.totalComplaints}
          subtext={`${overview.openComplaints} open/in-progress • ${overview.resolvedComplaints} resolved`}
          to="/complaints"
          icon={<FileSearch className="h-4 w-4" />}
        />

        {isAdmin ? (
          <>
            <MetricTile
              label="Active Departments"
              value={departments.filter((d) => d.isActive).length}
              subtext={`${departments.length} configured municipal departments`}
              to="/admin/departments"
              icon={<Building2 className="h-4 w-4" />}
            />
            <MetricTile
              label="Registered System Users"
              value={users.length}
              subtext={`${users.filter((u) => u.isActive).length} active accounts`}
              to="/admin/users"
              icon={<Users className="h-4 w-4" />}
            />
            <MetricTile
              label="Pending Interventions"
              value={overview.activeInterventionsCount}
              subtext={`Intelligence engine: ${settings?.anomalyEngineStatus ?? 'simulated'}`}
              to="/interventions"
              icon={<ClipboardCheck className="h-4 w-4" />}
              accentTone="warning"
            />
          </>
        ) : (
          <>
            <MetricTile
              label="Recurring Issue Clusters"
              value={overview.activeClusterCount}
              subtext={`${overview.repeatIssueCount} repeat-indicator complaints`}
              to="/clusters"
              icon={<Network className="h-4 w-4" />}
              accentTone="warning"
            />
            <MetricTile
              label={isOfficer ? 'Hypotheses Awaiting Review' : 'Active Root-Cause Hypotheses'}
              value={isOfficer ? overview.pendingHypothesesCount : hypotheses.length}
              subtext={`${overview.pendingHypothesesCount} pending officer review`}
              to="/root-causes"
              icon={<GitBranch className="h-4 w-4" />}
              accentTone={overview.pendingHypothesesCount > 0 ? 'warning' : 'success'}
            />
            <MetricTile
              label={isOfficer ? 'Reopened & Repeat Alerts' : 'Active & Completed Interventions'}
              value={isOfficer ? overview.reopenedComplaints : interventions.length}
              subtext={
                isOfficer
                  ? `${overview.activeInterventionsCount} active dept interventions`
                  : `${overview.activeInterventionsCount} in progress • ${interventions.filter((i) => i.status === 'completed').length} completed`
              }
              to={isOfficer ? '/resolution-quality' : '/interventions'}
              icon={
                isOfficer ? (
                  <RotateCcw className="h-4 w-4" />
                ) : (
                  <ClipboardCheck className="h-4 w-4" />
                )
              }
              accentTone={isOfficer && overview.reopenedComplaints > 0 ? 'danger' : 'default'}
            />
          </>
        )}
      </div>

      {/* Main Split: Trend / Department Comparison + Actionable Queue */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-md border border-slate-200 bg-white p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {isAnalyst
                  ? 'Cross-Department Complaint Volume & Repeat Indicators'
                  : 'Complaint Trend & Repeat-Issue Trajectory'}
              </h2>
              <p className="text-xs text-slate-500">
                {isAnalyst
                  ? 'Click any department bar to inspect department-filtered complaints.'
                  : 'Observed intake, repeat-flagged records, and resolved volume.'}
              </p>
            </div>
            <Link
              to={isAnalyst ? '/analytics/departments' : '/analytics/trends'}
              className="text-xs font-medium text-blue-800 hover:underline whitespace-nowrap"
            >
              Full analysis →
            </Link>
          </div>
          {isAnalyst ? (
            <DepartmentBarChart
              data={overview.departmentDistribution}
              onSelectDepartment={(id) => navigate(`/complaints?departmentId=${id}`)}
            />
          ) : (
            <ComplaintTrendChart data={trends} />
          )}
        </section>

        {/* Priority Investigation Queue */}
        <section className="rounded-md border border-slate-200 bg-white p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              {isAdmin
                ? 'Intelligence & System Status'
                : 'Root-Cause Hypotheses Requiring Attention'}
            </h2>
            <Link
              to={isAdmin ? '/admin/settings' : '/root-causes'}
              className="text-xs font-medium text-blue-800 hover:underline"
            >
              {isAdmin ? 'Settings →' : 'View all →'}
            </Link>
          </div>

          {isAdmin ? (
            <div className="space-y-3 text-xs">
              <div className="rounded border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">Data Adapter Mode</span>
                  <Badge tone="warning">
                    {settings?.intelligenceMode === 'mock_demo' ? 'Demo Mock' : 'FastAPI Live'}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-600">{settings?.semanticModelName}</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded border border-slate-200 p-3">
                  <p className="text-slate-500">Anomaly Engine</p>
                  <p className="mt-1 font-semibold text-slate-900 capitalize">
                    {settings?.anomalyEngineStatus}
                  </p>
                </div>
                <div className="rounded border border-slate-200 p-3">
                  <p className="text-slate-500">LLM Explanation</p>
                  <p className="mt-1 font-semibold text-slate-900 capitalize">
                    {settings?.llmExplanationEngineStatus}
                  </p>
                </div>
              </div>
              <div className="pt-1">
                <p className="mb-2 font-semibold text-slate-800">Recent System Activity</p>
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {auditLogs.slice(0, 3).map((log) => (
                    <div key={log.id} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">{log.action}</span>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-600 truncate">
                        {log.actorName} • {log.details}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : hypotheses.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No root-cause hypotheses in this scope yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {hypotheses.slice(0, 4).map((hyp) => {
                const meta = HYPOTHESIS_STATUS_META[hyp.reviewStatus];
                return (
                  <Link
                    key={hyp.id}
                    to={`/root-causes/${hyp.id}`}
                    className="block py-3 hover:bg-slate-50 -mx-2 px-2 rounded transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        {hyp.code} • {hyp.affectedLocalities.join(', ')}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-900 line-clamp-2">
                      {hyp.title}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {hyp.supportingComplaintCount} supporting complaints • AI-generated hypothesis
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Grid: Clusters, Geographic Hotspots & Active Interventions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Emerging Clusters */}
        <section className="rounded-md border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Emerging Issue Clusters</h2>
            <Link to="/clusters" className="text-xs font-medium text-blue-800 hover:underline">
              Explore →
            </Link>
          </div>
          <div className="space-y-2.5">
            {clusters.slice(0, 3).map((c) => (
              <Link
                key={c.id}
                to={`/clusters/${c.id}`}
                className="block rounded border border-slate-200 p-3 hover:border-blue-300"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-blue-900">
                    {c.code}
                  </span>
                  <Badge tone={c.trendDirection === 'rising' ? 'danger' : 'neutral'}>
                    {c.complaintCount} complaints
                  </Badge>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900">{c.title}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {c.localities.join(', ')} • HI:{c.languageDistribution.hi} EN:
                  {c.languageDistribution.en} Hinglish:{c.languageDistribution.hinglish}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Geographic Hotspots */}
        <section className="rounded-md border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Indore Hotspot Summary</h2>
            <Link to="/geographic" className="text-xs font-medium text-blue-800 hover:underline">
              Open map →
            </Link>
          </div>
          <div className="space-y-2.5">
            {hotspots.slice(0, 3).map((h) => (
              <Link
                key={h.id}
                to={`/geographic?hotspotId=${h.id}`}
                className="flex items-start justify-between gap-2 rounded border border-slate-200 p-3 hover:border-blue-300"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-red-700 shrink-0" />
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {h.locality} ({h.ward})
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600 truncate">
                    {h.topCategories.join(', ')}
                  </p>
                </div>
                <Badge
                  tone={
                    h.severity === 'high'
                      ? 'danger'
                      : h.severity === 'medium'
                        ? 'warning'
                        : 'info'
                  }
                >
                  {h.complaintCount} cases
                </Badge>
              </Link>
            ))}
          </div>
        </section>

        {/* Intervention Progress */}
        <section className="rounded-md border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Intervention Tracker</h2>
            <Link to="/interventions" className="text-xs font-medium text-blue-800 hover:underline">
              Manage →
            </Link>
          </div>
          <div className="space-y-2.5">
            {interventions.slice(0, 3).map((iv) => {
              const meta = INTERVENTION_STATUS_META[iv.status];
              return (
                <Link
                  key={iv.id}
                  to={`/interventions/${iv.id}`}
                  className="block rounded border border-slate-200 p-3 hover:border-blue-300"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-500">{iv.code}</span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900 line-clamp-1">
                    {iv.title}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {iv.location} • Target: {iv.targetCompletionDate}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {/* Admin Department Summary Table */}
      {isAdmin && (
        <section className="rounded-md border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-800" />
              <h2 className="text-sm font-semibold text-slate-900">
                Department-Level Grievance Summary
              </h2>
            </div>
            {hasPermission(user, PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE) && (
              <Link
                to="/analytics/departments"
                className="text-xs font-medium text-blue-800 hover:underline"
              >
                Compare departments →
              </Link>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Department</th>
                  <th className="px-4 py-2.5 font-semibold">Total</th>
                  <th className="px-4 py-2.5 font-semibold">Repeat Indicators</th>
                  <th className="px-4 py-2.5 font-semibold">Reopened</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Drill-down</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.departmentDistribution.map((d) => (
                  <tr key={d.departmentId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{d.departmentName}</td>
                    <td className="px-4 py-2.5">{d.total}</td>
                    <td className="px-4 py-2.5">{d.repeatCount}</td>
                    <td className="px-4 py-2.5">
                      {d.reopenedCount > 0 ? (
                        <Badge tone="danger">{d.reopenedCount}</Badge>
                      ) : (
                        '0'
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        to={`/complaints?departmentId=${d.departmentId}`}
                        className="font-medium text-blue-800 hover:underline"
                      >
                        View complaints
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {isOfficer && overview.reopenedComplaints > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
            <span>
              <strong>{overview.reopenedComplaints}</strong> reopened complaint(s) detected in your
              department after prior resolution.
            </span>
          </div>
          <Link
            to="/resolution-quality"
            className="font-semibold text-red-900 underline hover:text-red-700"
          >
            Investigate Resolution Quality →
          </Link>
        </div>
      )}
    </div>
  );
}
