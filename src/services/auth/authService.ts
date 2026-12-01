import { INITIAL_USERS } from '@/services/mock/mockData';
import { setMockActorContext } from '@/services/mock/mockAdapter';
import { registerAuthTokenProvider } from '@/services/api/apiClient';
import type { AuthSession, LoginCredentials } from '@/types/api';
import type { UserRole } from '@/types/domain';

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
    currentToken = parsed.token;
    setMockActorContext(parsed.user.name, parsed.user.role);
    return parsed;
  } catch {
    return null;
  }
}

export function persistSession(session: AuthSession | null) {
  currentToken = session?.token ?? null;
  if (session) {
    setMockActorContext(session.user.name, session.user.role);
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } else {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

/**
 * Isolated mock authentication adapter for demo/development mode.
 * Production deployments must replace this with FastAPI JWT / OIDC verification.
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

  const matched =
    INITIAL_USERS.find(
      (u) =>
        u.email.toLowerCase() === idLower ||
        u.email.split('@')[0].toLowerCase() === idLower,
    ) ??
    (idLower === 'admin'
      ? INITIAL_USERS[0]
      : idLower === 'officer'
        ? INITIAL_USERS[1]
        : idLower === 'analyst'
          ? INITIAL_USERS[3]
          : null);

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
  const preset = DEMO_ACCOUNT_PRESETS.find((p) => p.role === role);
  const user = INITIAL_USERS.find((u) => u.email === preset?.email) ?? INITIAL_USERS[0];
  const session: AuthSession = {
    user,
    token: `demo-token-${user.role}-${Date.now()}`,
    isMockSession: true,
  };
  persistSession(session);
  return session;
}
