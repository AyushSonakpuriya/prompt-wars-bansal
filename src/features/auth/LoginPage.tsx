import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { apiConfigSummary } from '@/services/api';
import { DEMO_ACCOUNT_PRESETS } from '@/services/auth/authService';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/FormControls';
import { DemoDataNotice } from '@/components/ui/States';

export function LoginPage() {
  const { login, switchRoleDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';
  const isMockMode = apiConfigSummary.isMockDataMode;

  const [identifier, setIdentifier] = useState(
    isMockMode ? 'officer.water@indore-gie.gov.in' : '',
  );
  const [password, setPassword] = useState(isMockMode ? 'demo1234' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password.trim()) {
      setError('Email or username and password are required.');
      return;
    }
    setIsSubmitting(true);
    try {
      await login({ identifier, password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemo = async (role: (typeof DEMO_ACCOUNT_PRESETS)[number]['role']) => {
    setError(null);
    setIsSubmitting(true);
    try {
      await switchRoleDemo(role);
      navigate('/dashboard', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-100 px-4 py-10">
      <div className={isMockMode ? 'mx-auto w-full max-w-4xl' : 'mx-auto w-full max-w-lg'}>
        {isMockMode && (
          <div className="mb-4">
            <DemoDataNotice />
          </div>
        )}

        <div
          className={
            isMockMode
              ? 'grid overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm md:grid-cols-12'
              : 'overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm'
          }
        >
          {/* Left Sign-In Form */}
          <div className={isMockMode ? 'p-6 sm:p-8 md:col-span-7' : 'p-6 sm:p-8'}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-800 text-white">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-slate-900">
                  Grievance Intelligence Engine
                </h1>
                <p className="text-xs text-slate-500">
                  Internal Government Decision-Support Platform • Indore
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="text-base font-semibold text-slate-900">Officer & Analyst Sign In</h2>
              <p className="mt-1 text-xs text-slate-600">
                Authorized municipal administrators, department officers, and analysts only.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
                >
                  {error}
                </div>
              )}

              <Input
                label="Official Email or Username"
                name="identifier"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. officer.water@indore-gie.gov.in"
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className="text-xs font-medium text-slate-700">
                  Password <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-900 focus:border-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                className="w-full"
                leftIcon={<Lock className="h-4 w-4" />}
              >
                Sign In to Workspace
              </Button>
            </form>

            <p className="mt-5 text-[11px] leading-relaxed text-slate-500">
              {isMockMode
                ? 'Note: This demonstration uses an isolated mock authentication adapter. In production, authentication and department-level authorization are enforced by FastAPI and Supabase security policies.'
                : 'Authentication and department-level authorization are enforced server-side by the connected API.'}
            </p>
          </div>

          {/* Right Demo Role Access Panel (mock demo mode only) */}
          {isMockMode && (
            <div className="border-t border-slate-200 bg-slate-50 p-6 sm:p-8 md:col-span-5 md:border-l md:border-t-0">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-700">
                <UserCheck className="h-4 w-4 text-blue-800" />
                <span>Demo Environment Access</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Select a role below to evaluate role-aware dashboards, scoped permissions, and
                cross-module workflows using synthetic Indore data.
              </p>

              <div className="mt-4 space-y-2.5">
                {DEMO_ACCOUNT_PRESETS.map((preset) => (
                  <button
                    key={preset.role}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleQuickDemo(preset.role)}
                    className="w-full rounded-md border border-slate-200 bg-white p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{preset.label}</span>
                      <span className="text-[11px] font-medium text-blue-800">Enter →</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">{preset.email}</p>
                    <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                      {preset.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
