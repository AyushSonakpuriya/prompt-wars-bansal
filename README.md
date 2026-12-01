# Grievance Intelligence Engine — Frontend

An internal government decision-support frontend for Indore, Madhya Pradesh that transforms citizen grievances across **Hindi (हिन्दी)**, **English**, and **Hinglish** into semantic complaint clusters, root-cause hypotheses, geographic hotspot intelligence, resolution-quality monitoring, and tracked preventive interventions.

> **Important Note:** This application is an **internal government decision-support platform** for administrators, department officers, and analysts—not a public citizen grievance portal or generic AI chatbot. When running without a backend URL, all data and model outputs are **simulated Indore demonstration data** and do not represent live CM Helpline 181 statistics.

---

## Tech Stack

- **React 18** + **TypeScript**
- **Vite** (build & dev server)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **React Router DOM v7**
- **Recharts** (operational trends, department comparisons, before-and-after metrics)
- **Leaflet & React Leaflet** (interactive Indore spatial hotspots & complaint markers)
- **Lucide React** (enterprise iconography)
- **Vitest + Testing Library** (automated unit & integration tests)

---

## Project Setup & Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Typecheck
npm run typecheck

# Run automated test suite
npm test

# Production build
npm run build
```

---

## Environment Variables

Copy `.env.example` to `.env` when integrating with the FastAPI backend:

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Base URL of the FastAPI backend (e.g. `https://api.example.com`). Leave empty to run with the built-in mock adapter. | `""` |
| `VITE_USE_MOCK_DATA` | Set `"true"` to force the local Indore demo adapter, or `"false"` when `VITE_API_BASE_URL` is configured. | `"true"` |

---

## Demo Roles & Accounts

When running in mock demo mode, you can sign in via `/login` using any of the demo presets or switch roles from the top-right profile menu:

| Role | Demo Account Email | Scope & Capabilities |
|---|---|---|
| **System Administrator** | `admin@indore-gie.gov.in` | System-wide dashboard, all departments, user & department management, audit log, system settings. |
| **Department Officer** | `officer.water@indore-gie.gov.in` | Scoped to *Water Supply & Narmada Pipeline*: department dashboard, complaints, clusters, root-cause review, hotspots, resolution quality, recommendations, interventions. |
| **Analyst / Senior Officer** | `analyst@indore-gie.gov.in` | Cross-department analytics, trend spikes, department comparisons, cluster & hypothesis inspection, intervention outcome tracking (read-only on admin & review mutations). |

*(Any password of 4+ characters is accepted by the isolated mock auth adapter in demo mode. Production authentication and authorization must be enforced by FastAPI.)*

---

## Implemented Modules

1. **Overview & Authentication**: Login page with validation & demo role access, role-aware Dashboards, 403 Unauthorized, 404 Not Found.
2. **All Complaints & Detail View**: Searchable, filterable, sortable, paginated list supporting Devanagari Hindi, English, and Hinglish; side drawer & full detail page with semantic similarity links, cluster link, and resolution/event timeline; internal grievance intake modal.
3. **Complaint Clusters / Complaint DNA**: Semantic cluster list and detail view distinguishing cross-lingual cluster membership from exact duplicate filings.
4. **Root-Cause Intelligence**: AI-generated hypotheses clearly distinguished from officer-verified findings; evidence drill-down with supporting complaints; officer Accept / Modify / Reject controls with audit notes.
5. **Geographic Complaint Intelligence**: Interactive Indore Leaflet map with hotspot circles, complaint markers, filters, map/list toggle, and hotspot investigation panel.
6. **Resolution Quality & Repeat-Risk**: Non-punitive investigation view for reopened and repeat-flagged grievances, side-by-side prior resolution comparison, and honest `Analysis pending` state when backend scores are absent.
7. **Preventive Recommendations & Intervention Tracker**: AI recommendations review & conversion into interventions; all 6 intervention statuses (`Proposed`, `Under review`, `Approved`, `In progress`, `Completed`, `Rejected`); timeline updates; before-and-after measurements with correlation disclaimer and insufficient-data states.
8. **Analytics**: Overview charts, Department Performance comparison (without punitive officer rankings), and Trend Analysis with backend-flagged anomaly spikes.
9. **Administration**: User management, Department management, System Activity / Audit Log, and System Settings.

---

## FastAPI Backend, Database & Deployment

- **Backend (`backend/`):** FastAPI REST API (`uvicorn app.main:app --host 127.0.0.1 --port 8001`), pure-Python PostgreSQL connectivity (`SQLAlchemy==2.0.40` + `pg8000`) to Supabase (`pgvector` + `PostGIS`), JWT + bcrypt RBAC with department isolation, and live Gemini (`gemini-embedding-001` & `gemini-2.5-flash`) intelligence with deterministic fallback.
- **Backend Automated Tests (`backend/`):**
  ```bash
  cd backend
  .\venv\Scripts\python.exe -m pytest -v
  ```
- **Re-seed Clean Indore Demo Baseline (`100` complaints):**
  ```bash
  cd backend
  .\venv\Scripts\python.exe -m app.database.seed_db --reset
  ```
- **Deployment Configs:** [render.yaml](render.yaml) (FastAPI backend) and [vercel.json](vercel.json) (React SPA frontend).
