import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/app/providers/AuthContext';
import { ROLE_LABELS } from '@/constants/status';
import { apiConfigSummary, apiService } from '@/services/api';
import { DEMO_ACCOUNT_PRESETS } from '@/services/auth/authService';
import { getEffectiveDepartmentScope } from '@/app/permissions/permissions';
import type { NotificationItem, UserRole } from '@/types/domain';
import { formatDateTime } from '@/utils/formatters';

interface TopHeaderProps {
  onOpenMobileMenu: () => void;
}

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: '/dashboard', title: 'Operational Dashboard' },
  { prefix: '/complaints/', title: 'Complaint Investigation Detail' },
  { prefix: '/complaints', title: 'All Complaints' },
  { prefix: '/clusters/', title: 'Complaint Cluster DNA Detail' },
  { prefix: '/clusters', title: 'Complaint Clusters / DNA' },
  { prefix: '/root-causes/', title: 'Root-Cause Hypothesis Evidence' },
  { prefix: '/root-causes', title: 'Root-Cause Intelligence' },
  { prefix: '/geographic', title: 'Geographic Intelligence — Indore' },
  { prefix: '/resolution-quality', title: 'Resolution Quality & Repeat-Risk' },
  { prefix: '/interventions/', title: 'Intervention Detail & Outcomes' },
  { prefix: '/interventions', title: 'Preventive Intervention Tracker' },
  { prefix: '/recommendations', title: 'AI Preventive Recommendations' },
  { prefix: '/analytics/departments', title: 'Department Performance' },
  { prefix: '/analytics/trends', title: 'Trend Analysis & Spikes' },
  { prefix: '/analytics', title: 'Analytics Overview' },
  { prefix: '/admin/users', title: 'User Management' },
  { prefix: '/admin/departments', title: 'Department Management' },
  { prefix: '/admin/audit-logs', title: 'System Activity / Audit Log' },
  { prefix: '/admin/settings', title: 'System Settings' },
];

export function TopHeader({ onOpenMobileMenu }: TopHeaderProps) {
  const { user, switchRoleDemo, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const pageTitle =
    ROUTE_TITLES.find((r) => location.pathname.startsWith(r.prefix))?.title ??
    'Grievance Intelligence Engine';

  useEffect(() => {
    const controller = new AbortController();
    const deptScope = getEffectiveDepartmentScope(user) ?? null;
    apiService
      .getNotifications(deptScope, controller.signal)
      .then(setNotifications)
      .catch(() => {
        // Non-blocking notification fetch
      });
    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/complaints?search=${encodeURIComponent(q)}` : '/complaints');
  };

  const handleRoleSwitch = async (role: UserRole) => {
    await switchRoleDemo(role);
    setShowProfileMenu(false);
    navigate('/dashboard');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{pageTitle}</p>
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-500">
            <span>Indore Municipal Intelligence</span>
            {user?.departmentName && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-medium text-blue-900">
                  <Building2 className="h-3 w-3" />
                  {user.departmentName}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Global Search + Demo Pill + Notifications + Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        <form onSubmit={handleGlobalSearch} className="hidden md:flex items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search complaints, ID, locality..."
              aria-label="Global complaint search"
              className="h-8 w-56 lg:w-64 rounded-md border border-slate-300 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white"
            />
          </div>
        </form>

        {apiConfigSummary.isMockDataMode && (
          <span
            title="Running with synthetic Indore demo dataset"
            className="hidden sm:inline-flex items-center rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
          >
            DEMO MODE
          </span>
        )}

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setShowNotifications((s) => !s)}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={showNotifications}
            aria-haspopup="dialog"
            className="relative rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              role="dialog"
              aria-label="Intelligence alerts"
              className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-md border border-slate-200 bg-white shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-slate-900">
                  Intelligence Alerts ({notifications.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                  }
                  className="text-[11px] font-medium text-blue-800 hover:underline cursor-pointer"
                >
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">No alerts.</p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifications((prev) =>
                          prev.map((item) => (item.id === n.id ? { ...item, read: true } : item)),
                        );
                        setShowNotifications(false);
                        navigate(n.targetPath);
                      }}
                      className="block w-full px-3.5 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                        {!n.read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-blue-700" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{formatDateTime(n.createdAt)}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile & Demo Role Switcher */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setShowProfileMenu((s) => !s)}
            className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-left hover:bg-slate-50 cursor-pointer"
            aria-label="User account and role menu"
            aria-expanded={showProfileMenu}
            aria-haspopup="menu"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-800 text-xs font-semibold text-white">
              {user?.name
                .split(' ')
                .slice(0, 2)
                .map((p) => p[0])
                .join('') ?? 'U'}
            </div>
            <div className="hidden sm:block max-w-[140px]">
              <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
              <p className="truncate text-[11px] text-slate-500">
                {user ? ROLE_LABELS[user.role] : ''}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {showProfileMenu && (
            <div
              role="menu"
              aria-label="User account and role menu"
              className="absolute right-0 mt-2 w-72 rounded-md border border-slate-200 bg-white shadow-lg"
            >
              <div className="border-b border-slate-200 px-3.5 py-3">
                <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
                <p className="text-xs text-slate-500">{user?.email}</p>
                <p className="mt-1 text-[11px] font-medium text-blue-800">
                  {user ? ROLE_LABELS[user.role] : ''}
                </p>
                {user?.departmentName && (
                  <p className="mt-0.5 text-[11px] text-slate-600">{user.departmentName}</p>
                )}
              </div>

              {/* Clearly labeled Development/Demo Role Switcher (mock demo mode only) */}
              {apiConfigSummary.isMockDataMode && (
                <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <UserCheck className="h-3 w-3" />
                    Demo Role Switcher
                  </p>
                  <div className="space-y-1">
                    {DEMO_ACCOUNT_PRESETS.map((preset) => {
                      const isCurrent = user?.role === preset.role;
                      return (
                        <button
                          key={preset.role}
                          type="button"
                          onClick={() => handleRoleSwitch(preset.role)}
                          className={`w-full rounded px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-blue-800 text-white font-medium'
                              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-500">
                    Demo-only UX switch. Production security is enforced by FastAPI.
                  </p>
                </div>
              )}

              <div className="p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                    navigate('/login');
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
