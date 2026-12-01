# Project Status — Grievance Intelligence Engine

**Last Updated:** 2026-12-01  
**Git Branch / Remote:** `main` (`origin/main`)  
**`backend/.env` & root `.env`:** Gitignored and preserved untouched

---

## Completed Architecture, Optimizations & Audit Fixes

1. **Pure-Python PostgreSQL Driver (`SQLAlchemy==2.0.40` + `pg8000==1.31.7`):**
   - Replaced `SQLAlchemy 2.1.x` / `psycopg` (blocked by Windows Smart App Control) with pure-Python `SQLAlchemy==2.0.40` and `pg8000==1.31.7`.
   - `backend/app/core/config.py` normalizes `DATABASE_URL` to `postgresql+pg8000://` and percent-encodes password characters safely.
   - `backend/app/database/connection.py` configures TLS `ssl_context` for Supabase and registers `pgvector` on connect for `Vector(768)` + `PostGIS` `Geography(POINT, 4326)` support.

2. **Security, RBAC & Prompt Safety:**
   - `backend/app/core/security.py` & `auth.py`: `bcrypt` password verification, `PyJWT` auth, SQL-filtered user lookup, strict `require_permission(...)` and `department_officer` scoping across all endpoints.
   - `backend/app/main.py`: Defensive HTTP headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store` on `/auth/*`) + strict `CORS_ORIGINS`.
   - `backend/app/schemas/api.py` & `ai.py`: Strict Pydantic schemas (`GenerateInsightsRequestIn`, `GenerateRecommendationsRequestIn`), PII redaction (`redact_pii`), `<citizen_grievance_data>` / `<hypothesis_context>` prompt-injection framing, and collision-free UUID suffixes (`uuid4().hex`).

3. **Query & AI Efficiency:**
   - `backend/app/services/intelligence.py`: Server-side `pgvector` HNSW `cosine_distance` query with bounded `LIMIT`, in-memory LRU cache (`OrderedDict`, max 128) for live `gemini-embedding-001` vectors, and reuse of `target.embedding` in `POST /complaints` & `POST /ai/similar`.
   - `complaints.py`, `clusters.py`, `analytics.py`, `ai.py`: `defer(...)` / `load_only(...)` projections avoid pulling unserialized 768-dim `Vector` and `Geography` blobs over remote Postgres.

4. **Frontend Accessibility (WCAG AA) & Alignment (`src/`):**
   - `AppShell.tsx`: Skip-to-main-content link and `<main id="main-content" tabIndex={-1}>`.
   - `Sidebar.tsx` & `TopHeader.tsx`: Mobile dialog focus trap/Escape handling (`useDialogAccessibility`), semantic `role="dialog"` / `role="menu"` / `role="menuitem"`, and WCAG AA `text-slate-500` contrast fixes.
   - `DataTable.tsx`, `Pagination.tsx`, `IndoreHotspotMap.tsx`, `ComplaintsPage.tsx`, `GeographicIntelligencePage.tsx`: `aria-sort` on sortable headers, `<nav aria-label="Table pagination">`, map landmark `role="region"`, `aria-pressed` view toggles, `role="alert"` / `aria-live="polite"` announcements, and dynamic PostGIS vs demo-mode notices.

5. **Deployment Configuration (`Phase 14`):**
   - [render.yaml](render.yaml) (FastAPI backend) and [vercel.json](vercel.json) (Vite SPA rewrite `/(.*) -> /index.html`).

---

## Verification Results

| Check | Result | Details |
|---|---|---|
| Clean Demo Seed Reset (`seed_db --reset`) | **PASS** | `.\venv\Scripts\python.exe -m app.database.seed_db --reset` -> `{'embeddingEngine': 'gemini-embedding-001', 'departments': 4, 'users': 5, 'locations': 10, 'clusters': 5, 'complaints': 100, 'geographicHotspots': 5, 'rootCauseHypotheses': 4, 'recommendations': 3, 'interventions': 3, 'interventionMetrics': 3, 'auditLogs': 4, 'notifications': 4}`. |
| Backend Automated Test Suite (`pytest`) | **PASS** | `.\venv\Scripts\python.exe -m pytest -v` -> **9 passed, 1 warning** in `211.23s`. |
| Frontend TypeScript Check | **PASS** | `npm run typecheck` (`tsc --noEmit`) exited `0` (0 errors). |
| Frontend Vitest Suite | **PASS** | `npm test -- --run` -> **Test Files 8 passed (8), Tests 33 passed (33)**. |
| Frontend Production Build | **PASS** | `npm run build` (`tsc -b && vite build`) exited `0`, built `dist/` bundle in `5.11s`. |
