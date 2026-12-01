import { apiConfigSummary } from '@/services/api';
import {
  findMockUserByIdentifier,
  findMockUserByRole,
  setMockActorContext,
} from '@/services/mock/mockAdapter';
import { registerAuthTokenProvider } from '@/services/api/apiClient';
import type { AuthSession, LoginCredentials } from '@/types/api';
import type { User, UserRole } from '@/types/domain';

const SESSION_STORAGE_KEY = 'gie_indore_demo_session_v1';

export interface DemoAccountPreset {
  role: UserRole;
  label: string;
  email: string;
  description: string;
}

export const DEMO_ACCOUNT_PRESETS: DemoAccountPreset[] = [
  {
    role: 'system_admin',
    label: 'System Administrator',
    email: 'admin@indore-gie.gov.in',
    description: 'Platform oversight, user/department management, audit logs, and all modules.',
  },
  {
    role: 'department_officer',
    label: 'Department Officer (Water Supply)',
    email: 'officer.water@indore-gie.gov.in',
    description: 'Scoped to Water Supply & Narmada Pipeline: clusters, hypotheses, hotspots, interventions.',
  },
  {
    role: 'analyst',
    label: 'Analyst / Senior Officer',
    email: 'analyst@indore-gie.gov.in',
    description: 'Cross-department analytics, trend spikes, repeat-risk monitoring, and outcome evaluation.',
  },
];

let currentToken: string | null = null;
registerAuthTokenProvider(() => currentToken);

export function loadStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.id || !parsed?.user?.role) return null;
    // Never accept demo sessions when running against the real REST backend
    if (!apiConfigSummary.isMockDataMode && parsed.isMockSession) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    currentToken = parsed.token;
    if (parsed.isMockSession) {
      setMockActorContext(parsed.user.name, parsed.user.role);
    }
    return parsed;
  } catch {
    return null;
  }
}

export function persistSession(session: AuthSession | null) {
  currentToken = session?.token ?? null;
  if (session) {
    if (session.isMockSession) {
      setMockActorContext(session.user.name, session.user.role);
    }
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

/**
 * Authenticates via FastAPI (/auth/login) when VITE_API_BASE_URL is configured
 * and VITE_USE_MOCK_DATA is "false", or via the isolated demo adapter in mock mode.
 */
export async function authenticateUser(
  credentials: LoginCredentials,
): Promise<AuthSession> {
  if (apiConfigSummary.isMockDataMode) {
    return authenticateDemoUser(credentials);
  }

  const identifier = credentials.identifier.trim();
  const password = credentials.password;
  if (!identifier || !password.trim()) {
    throw new Error('Please enter both email/username and password.');
  }

  const base = (apiConfigSummary.apiBaseUrl ?? '').replace(/\/+$/, '');
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });

  if (!res.ok) {
    let detail = `Authentication failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: string; message?: string };
      detail = body.detail || body.message || detail;
    } catch {
      // Ignore parse errors on non-JSON responses
    }
    throw new Error(detail);
  }

  const data = (await res.json()) as { user: User; token: string };
  if (!data?.user?.id || !data?.user?.role || !data?.token) {
    throw new Error('Invalid authentication response from server.');
  }

  const session: AuthSession = {
    user: data.user,
    token: data.token,
    isMockSession: false,
  };
  persistSession(session);
  return session;
}

/**
 * Isolated mock authentication adapter for demo/development mode.
 * Production deployments must use FastAPI JWT / OIDC verification.
 */
export async function authenticateDemoUser(
  credentials: LoginCredentials,
): Promise<AuthSession> {
  await new Promise((r) => setTimeout(r, 220));
  const idLower = credentials.identifier.trim().toLowerCase();

  if (!idLower || !credentials.password.trim()) {
    throw new Error('Please enter both email/username and password.');
  }

  if (credentials.password.trim().length < 4) {
    throw new Error('Invalid credentials. Demo passwords must be at least 4 characters.');
  }

  const matched = findMockUserByIdentifier(idLower);

  if (!matched) {
    throw new Error(
      'Unrecognized demo account. Use one of the listed Indore officer/admin/analyst accounts.',
    );
  }

  if (!matched.isActive) {
    throw new Error('This account has been deactivated by an administrator.');
  }

  const session: AuthSession = {
    user: matched,
    token: `demo-token-${matched.role}-${Date.now()}`,
    isMockSession: true,
  };
  persistSession(session);
  return session;
}

export async function switchDemoRole(role: UserRole): Promise<AuthSession> {
  if (!apiConfigSummary.isMockDataMode) {
    throw new Error('Role switching is disabled outside local demo mode.');
  }
  const preset = DEMO_ACCOUNT_PRESETS.find((p) => p.role === role);
  const user =
    (preset?.email ? findMockUserByIdentifier(preset.email) : null) ??
    findMockUserByRole(role);
  if (!user || !user.isActive) {
    throw new Error(`No active demo account available for role ${role}.`);
  }
  const session: AuthSession = {
    user,
    token: `demo-token-${user.role}-${Date.now()}`,
    isMockSession: true,
  };
  persistSession(session);
  return session;
}
