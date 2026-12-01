import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  authenticateDemoUser,
  loadStoredSession,
  persistSession,
  switchDemoRole,
} from '@/services/auth/authService';
import type { AuthSession, LoginCredentials } from '@/types/api';
import type { User, UserRole } from '@/types/domain';

interface AuthContextValue {
  session: AuthSession | null;
  user: User | null;
  isAuthenticated: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthSession>;
  switchRoleDemo: (role: UserRole) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredSession());

  const login = useCallback(async (credentials: LoginCredentials) => {
    const next = await authenticateDemoUser(credentials);
    setSession(next);
    return next;
  }, []);

  const switchRoleDemo = useCallback(async (role: UserRole) => {
    const next = await switchDemoRole(role);
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    persistSession(null);
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAuthenticated: Boolean(session?.user),
        login,
        switchRoleDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
