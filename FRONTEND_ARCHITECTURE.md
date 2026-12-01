# Frontend Architecture — Grievance Intelligence Engine

## 1. Architectural Principles

1. **Clear Separation of Concerns**: Application shell, routing, centralized permissions, reusable UI primitives, feature modules, typed API clients, and mock data providers live in separate layers.
2. **Single Reusable Page Architecture Across Roles**: Rather than duplicating pages per role, routes render shared feature modules that query centralized permissions (`hasPermission`) and department scoping (`getEffectiveDepartmentScope`).
3. **Interconnected Entity Graph**: All mock and API models preserve consistent IDs across:
   `Complaint → SemanticSimilarity → ComplaintCluster → RootCauseHypothesis → Recommendation → Intervention → InterventionMetrics` (plus `GeographicHotspot`).
4. **Epistemic & Statistical Honesty**:
   - AI-generated hypotheses and recommendations are explicitly labeled as AI-generated and never presented as verified official facts until reviewed by an officer.
   - Missing repeat-risk scores, similarity scores, or post-intervention metrics display `Analysis pending` / `Insufficient data` states instead of fabricated numbers.
   - Before-and-after intervention charts explicitly note observed association rather than causation.
5. **No Ground-Truth Leakage**: Offline evaluation ground-truth metadata is never imported into frontend types, mock stores, or UI views.

---

## 2. Directory Structure

```text
src/
  app/
    App.tsx                  # Root providers (Auth, Toast) and router
    navigation/navConfig.ts  # Role-permission-driven sidebar groups
    permissions/
      permissions.ts         # Centralized PERMISSIONS & ROLE_PERMISSIONS map
      PermissionGate.tsx     # Declarative UI permission guard
    providers/
      AuthContext.tsx        # Session state, login, logout, demo role switcher
      ToastContext.tsx       # Non-blocking action feedback toasts
    router/
      AppRouter.tsx          # Nested React Router routes + 403/404
      RouteGuards.tsx        # RequireAuth & RequirePermission wrappers
  components/
    charts/AnalyticsCharts.tsx   # Recharts trend, bar, distribution, before-after charts
    layout/AppShell.tsx          # Persistent sidebar + header + demo notice shell
    maps/IndoreHotspotMap.tsx    # React Leaflet Indore map with hotspots & markers
    navigation/
      Sidebar.tsx                # Collapsible desktop sidebar + mobile drawer
      TopHeader.tsx              # Page title, global search, notifications, profile/demo switch
    ui/                          # Reusable enterprise UI primitives (Button, Badge, DataTable, etc.)
  constants/
    indore.ts                    # Indore center & synthetic ward/locality references
    status.ts                    # Accessible badge tones & status metadata
  features/
    auth/                        # LoginPage, UnauthorizedPage, NotFoundPage
    dashboard/                   # Role-aware DashboardPage
    complaints/                  # ComplaintsPage, ComplaintDetailPage, ComplaintDetailContent
    complaint-clusters/          # ClustersPage, ClusterDetailPage
    root-causes/                 # RootCausesPage, RootCauseDetailPage
    geographic-intelligence/     # GeographicIntelligencePage
    resolution-quality/          # ResolutionQualityPage
    recommendations/             # RecommendationsPage
    interventions/               # InterventionsPage, InterventionDetailPage
    analytics/                   # AnalyticsOverviewPage, DepartmentPerformancePage, TrendAnalysisPage
    admin/                       # UsersManagementPage, DepartmentsManagementPage, AuditLogPage, SystemSettingsPage
  services/
    api/
      apiClient.ts               # FastAPI REST client implementation
      index.ts                   # Adapter switcher (mock vs FastAPI)
    auth/
      authService.ts             # Isolated mock authentication adapter
    mock/
      mockData.ts                # Interconnected synthetic Indore dataset (HI/EN/Hinglish)
      mockAdapter.ts             # Stateful demo implementation of ApiClientContract
  types/
    domain.ts                    # Shared domain interfaces
    api.ts                       # Typed request/response contracts & ApiClientContract
  utils/
    formatters.ts                # Date, percentage, signed delta, className helpers
```

---

## 3. Centralized Role & Permission Model

Permissions are defined in `src/app/permissions/permissions.ts`:
- `system_admin`: Full platform oversight, user/department management, audit logs, system settings, and all intelligence modules.
- `department_officer`: Scoped to `user.departmentId` via `getEffectiveDepartmentScope(user)`. Can investigate complaints, clusters, hypotheses, hotspots, resolution quality, review hypotheses/recommendations, and manage interventions. Cannot access `/admin/*` or cross-department comparison pages.
- `analyst`: Cross-department read access to dashboards, complaints, clusters, hypotheses, hotspots, resolution quality, interventions, and all analytics modules. Cannot mutate hypothesis reviews, create interventions, or access `/admin/*`.

> **Security Boundary:** Frontend permission checks control navigation and UI ergonomics only. Production authorization and department isolation must be enforced on every FastAPI endpoint and Supabase RLS policy.

---

## 4. Design Tokens & Multilingual Support

- **Typography**: `Inter` paired with `Noto Sans Devanagari` in `index.html` and `src/index.css` to ensure clean rendering of Hindi (`हिन्दी`), English, and Hinglish complaint text.
- **Palette**: Neutral slate canvas (`#F8FAFC`), white surfaces (`#FFFFFF`), slate borders (`#E2E8F0`), single primary civic blue accent (`#1E40AF`), and semantic status badges paired with labels/dots/icons (never relying on color alone).
- **Responsive Breakpoints**: Tested across desktop (`1440px`), laptop (`1024px`), tablet (`768px`), and mobile (`360px`–`390px`) using collapsible sidebar, mobile navigation drawer, horizontally scrollable data tables, and responsive Recharts/Leaflet containers.
