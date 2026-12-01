# Project Status — Grievance Intelligence Engine

**Last Updated:** 2026-12-01  
**Git Branch / Base Commit:** `main` @ `94c291a` (+ `backend/` implementation, `render.yaml`, `vercel.json`, root `.env` (gitignored), test/Vitest config updates, & `PROJECT_STATUS.md`)  
**`backend/.env`:** Preserved untouched (contains user-supplied Supabase `DATABASE_URL` & `GEMINI_API_KEY`)

---

## Completed Architecture & Integration

1. **Pure-Python PostgreSQL Driver (`SQLAlchemy==2.0.40` + `pg8000==1.31.7`):**
   - Replaced `SQLAlchemy 2.1.x` / `psycopg` (whose `.pyd` C extensions were blocked by Windows Smart App Control) with pure-Python `SQLAlchemy==2.0.40` and `pg8000==1.31.7`; updated `backend/requirements.txt` (including `pytest==9.2.0` and `httpx==0.29.0`) and `backend/.env.example`.
   - `backend/app/core/config.py` normalizes `postgresql+psycopg://` / `postgresql://` / `postgres://` URLs to `postgresql+pg8000://`, percent-encodes unescaped password characters via `authority.rsplit("@", 1)`, and strips libpq query parameters (`sslmode`, `channel_binding`).
   - `backend/app/database/connection.py` configures TLS `ssl_context` for remote Supabase pooler connections and registers `pgvector` on `@event.listens_for(engine, "connect")` for `Vector(768)` compatibility over `pg8000`.
   - `backend/app/models/models.py` uses `Column(...)` syntax compatible with Python 3.14.2 + `SQLAlchemy 2.0.40` across all 12 ORM tables (`Vector(768)` + `Geography(POINT, 4326)` + hidden `synthetic_scenario_tag`).

2. **JWT Authentication, RBAC & Department Isolation:**
   - `backend/app/core/security.py`: `bcrypt` password hashing/verification, `PyJWT` token creation/decoding, `get_current_user` dependency, centralized `ROLE_PERMISSIONS`, `require_permission(...)`, and strict `get_effective_department_scope` / `enforce_department_access` isolation.
   - `backend/app/api/routes/auth.py`: `POST /auth/login` and `GET /auth/me`.

3. **Frontend-Contract REST Endpoints & Multilingual AI Services:**
   - `complaints.py`, `clusters.py`, `hypotheses.py`, `recommendations.py`, `interventions.py`, `analytics.py`, `admin.py`, `ai.py`, `router.py`, `main.py` covering all 29 OpenAPI paths / 34 operations with `gemini-embedding-001` (`outputDimensionality=768`, L2-normalized), `gemini-2.5-flash` insights/recommendations (with DB-grounded fallback), PII redaction, and `CORS_ORIGINS` support.

4. **Backend Automated Test Suite & Clean Demo Reset (`Phase 13`):**
   - `backend/tests/conftest.py` and `backend/tests/test_api_and_intelligence.py` implement 8 FastAPI `TestClient` integration tests covering `/health`, auth & JWT guards, RBAC & department isolation, multilingual Hindi/English/Hinglish semantic similarity, complaint intake & auto-clustering, hypothesis review & audit logs, intervention lifecycle & `hasSufficientData` metric honesty, and analytics/hotspots.
   - `backend/app/database/seed_db.py --reset` clears all 12 tables in reverse FK order and bulk-re-seeds the clean 100-record Indore baseline with `gemini-embedding-001` vectors.

5. **Deployment Configuration (`Phase 14`):**
   - `render.yaml`: Render Python Web Service (`rootDir: backend`, `buildCommand: pip install -r requirements.txt`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`).
   - `vercel.json`: Vite framework config with SPA rewrite `/(.*) -> /index.html` so direct client routes (`/complaints`, `/login`, etc.) never 404 on reload.
   - Root `.env` (gitignored) wires local frontend to `http://127.0.0.1:8001` (`VITE_USE_MOCK_DATA=false`), while `vite.config.ts` keeps Vitest isolated in mock mode (`VITE_USE_MOCK_DATA=true`).

---

## Verification Results

| Check | Result | Details |
|---|---|---|
| Backend Automated Test Suite (`pytest`) | **PASS** | `.\venv\Scripts\python.exe -m pytest -v` *(run via `python.exe -m pytest` because Smart App Control blocks unsigned `pytest.exe` shim)* -> **8 passed, 1 warning** in `193.12s`. |
| Clean Demo Seed Reset (`seed_db --reset`) | **PASS** | `.\venv\Scripts\python.exe -m app.database.seed_db --reset` -> `{'embeddingEngine': 'gemini-embedding-001', 'departments': 4, 'users': 5, 'locations': 10, 'clusters': 5, 'complaints': 100, 'geographicHotspots': 5, 'rootCauseHypotheses': 4, 'recommendations': 3, 'interventions': 3, 'interventionMetrics': 3, 'auditLogs': 4, 'notifications': 4}`. |
| Frontend TypeScript Check | **PASS** | `npm run typecheck` (`tsc --noEmit`) exited `0` (0 errors). |
| Frontend Vitest Suite | **PASS** | `npm test -- --run` -> **Test Files 8 passed (8), Tests 32 passed (32)**. |
| Frontend Production Build | **PASS** | `npm run build` (`tsc -b && vite build`) exited `0`, built `dist/` bundle in `5.55s`. |
| Live FastAPI & CORS (`http://127.0.0.1:8001`) | **PASS** | Background Uvicorn daemon `task-503` running; `GET /health` with `Origin: http://localhost:5173` returned `200`, `access-control-allow-origin: http://localhost:5173`, `{"status":"ok","environment":"development","database":"connected","extensions":["postgis","vector"],"gemini":"active"}`. |
