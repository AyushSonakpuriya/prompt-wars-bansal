# API Contracts — Grievance Intelligence Engine

The frontend communicates exclusively through `ApiClientContract` (`src/types/api.ts`), implemented by `createRestApiClient` (`src/services/api/apiClient.ts`) when `VITE_API_BASE_URL` is configured and `VITE_USE_MOCK_DATA` is `"false"`.

All endpoints expect JSON payloads and support `Authorization: Bearer <token>` headers when an auth provider is attached.

---

## 1. Established Initial Backend Endpoints

| Method | Endpoint | Purpose | Request / Query | Response Type |
|---|---|---|---|---|
| `GET` | `/complaints` | Paginated, filtered complaint list | `search`, `departmentId`, `category`, `language`, `locality`, `status`, `repeatOnly`, `dateFrom`, `dateTo`, `sortBy`, `sortOrder`, `page`, `pageSize` | `PaginatedResponse<Complaint>` |
| `POST` | `/complaints` | Internal staff grievance intake (authorized staff only) | `CreateComplaintPayload` | `Complaint` |
| `GET` | `/analytics/overview` | Overview KPIs & distributions | `departmentId`, `dateFrom`, `dateTo` | `AnalyticsOverviewData` |
| `GET` | `/analytics/trends` | Time-series volume & backend anomaly flags | `departmentId`, `dateFrom`, `dateTo` | `TrendPoint[]` |
| `GET` | `/analytics/hotspots` | PostGIS hotspot polygons/circles | `departmentId`, `category`, `locality`, `clusterId` | `GeographicHotspot[]` |
| `POST` | `/ai/similar` | Semantic similarity lookup via `pgvector` | `SimilarComplaintsRequest` (`complaintId` or `text`) | `SimilarComplaintsResponse` |
| `POST` | `/ai/insights` | *(Backend roadmap)* Trigger/fetch Gemini hypothesis generation | Cluster / scope payload | `RootCauseHypothesis[]` |
| `POST` | `/ai/recommendations` | *(Backend roadmap)* Trigger/fetch Gemini preventive recommendations | Hypothesis ID / scope | `Recommendation[]` |

---

## 2. Proposed Feature Endpoints (Currently Backed by Mock Adapter)

These contracts are typed in `src/types/api.ts` and `src/services/api/apiClient.ts` and require implementation in FastAPI before switching off mock mode:

| Method | Endpoint | Purpose | Response Type |
|---|---|---|---|
| `GET` | `/complaints/:id` | Single complaint with resolution history & event timeline | `Complaint` |
| `GET` | `/clusters` | Semantic clusters (`DBSCAN`/`HDBSCAN`) | `ComplaintCluster[]` |
| `GET` | `/clusters/:id` | Cluster metadata + grouped member complaints | `{ cluster: ComplaintCluster; complaints: Complaint[] }` |
| `GET` | `/hypotheses` | List root-cause hypotheses | `RootCauseHypothesis[]` |
| `GET` | `/hypotheses/:id` | Single hypothesis detail | `RootCauseHypothesis` |
| `PATCH` | `/hypotheses/:id/review` | Officer Accept / Modify / Reject + audit note | `RootCauseHypothesis` |
| `GET` | `/recommendations` | List AI preventive recommendations | `Recommendation[]` |
| `PATCH` | `/recommendations/:id` | Officer Approve / Reject recommendation | `Recommendation` |
| `GET` | `/interventions` | List interventions | `Intervention[]` |
| `GET` | `/interventions/:id` | Single intervention detail & progress timeline | `Intervention` |
| `POST` | `/interventions` | Create intervention (direct or from recommendation) | `Intervention` |
| `PATCH` | `/interventions/:id` | Update intervention status & progress log | `Intervention` |
| `GET` | `/interventions/:id/metrics` | Before-and-after complaint counts & validity flag | `InterventionMetrics` |
| `GET` | `/analytics/departments` | Cross-department comparison metrics | `DepartmentPerformanceSummary[]` |
| `GET` | `/departments` | List municipal departments | `Department[]` |
| `POST` | `/departments` | Create department (Admin) | `Department` |
| `PATCH` | `/departments/:id` | Update / toggle department (Admin) | `Department` |
| `GET` | `/users` | List platform users (Admin) | `User[]` |
| `POST` | `/users` | Create user account (Admin) | `User` |
| `PATCH` | `/users/:id` | Update role, department, or active status (Admin) | `User` |
| `GET` | `/audit-logs` | System & workflow audit trail (Admin) | `AuditLogEntry[]` |
| `GET` | `/notifications` | Role/department-scoped intelligence notifications | `NotificationItem[]` |
| `GET` | `/settings` | Platform configuration & ML engine health | `SystemSettingsState` |

---

## 3. Nullable Intelligence Fields Contract

To prevent the frontend from fabricating scores when backend batch jobs have not yet run, the following fields are explicitly nullable in `src/types/domain.ts`:
- `Complaint.similarityScore: number | null`
- `Complaint.repeatRiskScore: number | null`
- `ComplaintCluster.cohesionScore: number | null`
- `RootCauseHypothesis.confidenceScore: number | null`
- `InterventionMetrics.hasSufficientData: boolean` (paired with nullable counts and `insufficientDataReason`)
