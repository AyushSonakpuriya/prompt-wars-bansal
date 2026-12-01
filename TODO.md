# TODO — Roadmap & Integration Milestones

## Completed in Current Frontend Milestone
- [x] Vite + React + TypeScript + Tailwind CSS v4 project setup with Devanagari Hindi & English typography
- [x] Centralized RBAC permission model (`system_admin`, `department_officer`, `analyst`) and route guards
- [x] Responsive enterprise application shell (collapsible sidebar, mobile drawer, top header, global search, notifications, demo role switcher)
- [x] All 5 core capabilities implemented with interconnected synthetic Indore dataset:
  - [x] Complaint DNA & Repeat-Issue Detection (All Complaints, Complaint Detail, Complaint Clusters)
  - [x] Root-Cause Intelligence (Hypothesis list, evidence drill-down, officer Accept/Modify/Reject)
  - [x] Geographic Complaint Intelligence (React Leaflet Indore map, hotspots, markers, filters, detail panel)
  - [x] Resolution Quality & Repeat-Risk (Reopened/repeat inspection, prior resolution comparison, pending-analysis handling)
  - [x] Preventive Intervention Tracker & Recommendations (Approval, conversion, 6 statuses, before-and-after outcome measurements)
- [x] Analytics Overview, Department Performance, Trend Analysis, and Administration pages (Users, Departments, Audit Log, Settings)
- [x] Vitest + Testing Library suite for permissions, routing, RBAC, and core workflows

## Next Backend Integration Milestones
- [ ] Stand up FastAPI service with endpoints documented in `API_CONTRACTS.md`
- [ ] Configure Supabase PostgreSQL with `pgvector` (768-dim `intfloat/multilingual-e5-base` embeddings) and `PostGIS` spatial indexes
- [ ] Replace mock authentication adapter (`src/services/auth/authService.ts`) with FastAPI JWT / Supabase Auth + backend department RLS enforcement
- [ ] Wire `POST /ai/insights` and `POST /ai/recommendations` to Gemini API in FastAPI
- [ ] Wire `GET /analytics/trends` anomaly flags to scheduled `Isolation Forest` / statistical spike detector
- [ ] Implement `PATCH /settings` in FastAPI if runtime threshold tuning is required for administrators
- [ ] Add Playwright end-to-end browser tests once FastAPI staging environment is running
