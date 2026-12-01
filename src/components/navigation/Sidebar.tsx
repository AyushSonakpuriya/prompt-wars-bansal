import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Shield, X } from 'lucide-react';
import { NAVIGATION_GROUPS } from '@/app/navigation/navConfig';
import { hasPermission } from '@/app/permissions/permissions';
import { useAuth } from '@/app/providers/AuthContext';
import { useDialogAccessibility } from '@/components/ui/useDialogAccessibility';
import { cn } from '@/utils/formatters';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user } = useAuth();
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility(mobileOpen, mobileDrawerRef, onCloseMobile);

  const visibleGroups = NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasPermission(user, item.permission)),
  })).filter((g) => g.items.length > 0);

  const renderNavContent = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col bg-white border-r border-slate-200">
        {/* Product Brand */}
        <div
          className={cn(
            'flex h-14 items-center border-b border-slate-200 px-3',
            isCompact ? 'justify-center' : 'justify-between',
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-blue-800 text-white">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 leading-tight">
                  Grievance Intelligence
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  Indore Decision Support
                </p>
              </div>
            )}
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="hidden lg:inline-flex rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
          {visibleGroups.map((group) => (
            <div key={group.groupLabel}>
              {!isCompact && (
                <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.groupLabel}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        end={item.path === '/analytics' || item.path === '/dashboard'}
                        onClick={() => {
                          if (isMobile) onCloseMobile();
                        }}
                        title={isCompact ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                            isCompact && 'justify-center px-2',
                            isActive
                              ? 'bg-blue-50 text-blue-900 border border-blue-100'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 border border-transparent',
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Expand button when collapsed on desktop */}
        {!isMobile && isCompact && (
          <div className="border-t border-slate-200 p-2 flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-150',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/45"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div ref={mobileDrawerRef} tabIndex={-1} className="w-72 max-w-[85vw] h-full shadow-xl outline-none">
            {renderNavContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
