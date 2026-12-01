import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PERMISSIONS } from '@/app/permissions/permissions';
import { AppShell } from '@/components/layout/AppShell';
import { LoadingState } from '@/components/ui/States';
import { LoginPage } from '@/features/auth/LoginPage';
import { NotFoundPage, UnauthorizedPage } from '@/features/auth/StatusPages';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ComplaintsPage } from '@/features/complaints/ComplaintsPage';
import { ComplaintDetailPage } from '@/features/complaints/ComplaintDetailPage';
import { ClustersPage } from '@/features/complaint-clusters/ClustersPage';
import { ClusterDetailPage } from '@/features/complaint-clusters/ClusterDetailPage';
import { RootCausesPage } from '@/features/root-causes/RootCausesPage';
import { RootCauseDetailPage } from '@/features/root-causes/RootCauseDetailPage';
import { ResolutionQualityPage } from '@/features/resolution-quality/ResolutionQualityPage';
import { RecommendationsPage } from '@/features/recommendations/RecommendationsPage';
import { InterventionsPage } from '@/features/interventions/InterventionsPage';
import { InterventionDetailPage } from '@/features/interventions/InterventionDetailPage';
import { RequireAuth, RequirePermission } from './RouteGuards';

const GeographicIntelligencePage = lazy(() =>
  import('@/features/geographic-intelligence/GeographicIntelligencePage').then((m) => ({
    default: m.GeographicIntelligencePage,
  })),
);
const AnalyticsOverviewPage = lazy(() =>
  import('@/features/analytics/AnalyticsOverviewPage').then((m) => ({
    default: m.AnalyticsOverviewPage,
  })),
);
const DepartmentPerformancePage = lazy(() =>
  import('@/features/analytics/DepartmentPerformancePage').then((m) => ({
    default: m.DepartmentPerformancePage,
  })),
);
const TrendAnalysisPage = lazy(() =>
  import('@/features/analytics/TrendAnalysisPage').then((m) => ({
    default: m.TrendAnalysisPage,
  })),
);
const UsersManagementPage = lazy(() =>
  import('@/features/admin/UsersManagementPage').then((m) => ({
    default: m.UsersManagementPage,
  })),
);
const DepartmentsManagementPage = lazy(() =>
  import('@/features/admin/DepartmentsManagementPage').then((m) => ({
    default: m.DepartmentsManagementPage,
  })),
);
const AuditLogPage = lazy(() =>
  import('@/features/admin/AuditLogPage').then((m) => ({
    default: m.AuditLogPage,
  })),
);
const SystemSettingsPage = lazy(() =>
  import('@/features/admin/SystemSettingsPage').then((m) => ({
    default: m.SystemSettingsPage,
  })),
);

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState label="Loading module..." />}>
      <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_DASHBOARD}>
                <DashboardPage />
              </RequirePermission>
            }
          />

          {/* Complaint Intelligence */}
          <Route
            path="/complaints"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_COMPLAINTS}>
                <ComplaintsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/complaints/:id"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_COMPLAINTS}>
                <ComplaintDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="/clusters"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_CLUSTERS}>
                <ClustersPage />
              </RequirePermission>
            }
          />
          <Route
            path="/clusters/:id"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_CLUSTERS}>
                <ClusterDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="/root-causes"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_HYPOTHESES}>
                <RootCausesPage />
              </RequirePermission>
            }
          />
          <Route
            path="/root-causes/:id"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_HYPOTHESES}>
                <RootCauseDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="/geographic"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_GEOGRAPHIC}>
                <GeographicIntelligencePage />
              </RequirePermission>
            }
          />
          <Route
            path="/resolution-quality"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_RESOLUTION_QUALITY}>
                <ResolutionQualityPage />
              </RequirePermission>
            }
          />

          {/* Prevention & Action */}
          <Route
            path="/interventions"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_INTERVENTIONS}>
                <InterventionsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/interventions/:id"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_INTERVENTIONS}>
                <InterventionDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="/recommendations"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_RECOMMENDATIONS}>
                <RecommendationsPage />
              </RequirePermission>
            }
          />

          {/* Analytics */}
          <Route
            path="/analytics"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_ANALYTICS}>
                <AnalyticsOverviewPage />
              </RequirePermission>
            }
          />
          <Route
            path="/analytics/departments"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE}>
                <DepartmentPerformancePage />
              </RequirePermission>
            }
          />
          <Route
            path="/analytics/trends"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_TREND_ANALYSIS}>
                <TrendAnalysisPage />
              </RequirePermission>
            }
          />

          {/* Administration */}
          <Route
            path="/admin/users"
            element={
              <RequirePermission permission={PERMISSIONS.MANAGE_USERS}>
                <UsersManagementPage />
              </RequirePermission>
            }
          />
          <Route
            path="/admin/departments"
            element={
              <RequirePermission permission={PERMISSIONS.MANAGE_DEPARTMENTS}>
                <DepartmentsManagementPage />
              </RequirePermission>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <RequirePermission permission={PERMISSIONS.VIEW_AUDIT_LOGS}>
                <AuditLogPage />
              </RequirePermission>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequirePermission permission={PERMISSIONS.MANAGE_SETTINGS}>
                <SystemSettingsPage />
              </RequirePermission>
            }
          />

          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
      </Routes>
    </Suspense>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
