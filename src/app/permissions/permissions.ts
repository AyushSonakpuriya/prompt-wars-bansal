import type { User, UserRole } from '@/types/domain';

export const PERMISSIONS = {
  VIEW_DASHBOARD: 'view:dashboard',
  VIEW_ALL_DEPARTMENTS_DATA: 'view:all_departments_data',
  VIEW_COMPLAINTS: 'view:complaints',
  CREATE_COMPLAINT: 'create:complaint',
  VIEW_CLUSTERS: 'view:clusters',
  VIEW_HYPOTHESES: 'view:hypotheses',
  REVIEW_HYPOTHESIS: 'review:hypothesis',
  VIEW_GEOGRAPHIC: 'view:geographic',
  VIEW_RESOLUTION_QUALITY: 'view:resolution_quality',
  VIEW_RECOMMENDATIONS: 'view:recommendations',
  REVIEW_RECOMMENDATION: 'review:recommendation',
  VIEW_INTERVENTIONS: 'view:interventions',
  MANAGE_INTERVENTION: 'manage:intervention',
  VIEW_ANALYTICS: 'view:analytics',
  VIEW_DEPARTMENT_PERFORMANCE: 'view:department_performance',
  VIEW_TREND_ANALYSIS: 'view:trend_analysis',
  MANAGE_USERS: 'manage:users',
  MANAGE_DEPARTMENTS: 'manage:departments',
  VIEW_AUDIT_LOGS: 'view:audit_logs',
  MANAGE_SETTINGS: 'manage:settings',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  system_admin: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_ALL_DEPARTMENTS_DATA,
    PERMISSIONS.VIEW_COMPLAINTS,
    PERMISSIONS.CREATE_COMPLAINT,
    PERMISSIONS.VIEW_CLUSTERS,
    PERMISSIONS.VIEW_HYPOTHESES,
    PERMISSIONS.REVIEW_HYPOTHESIS,
    PERMISSIONS.VIEW_GEOGRAPHIC,
    PERMISSIONS.VIEW_RESOLUTION_QUALITY,
    PERMISSIONS.VIEW_RECOMMENDATIONS,
    PERMISSIONS.REVIEW_RECOMMENDATION,
    PERMISSIONS.VIEW_INTERVENTIONS,
    PERMISSIONS.MANAGE_INTERVENTION,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE,
    PERMISSIONS.VIEW_TREND_ANALYSIS,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.MANAGE_DEPARTMENTS,
    PERMISSIONS.VIEW_AUDIT_LOGS,
    PERMISSIONS.MANAGE_SETTINGS,
  ],
  department_officer: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_COMPLAINTS,
    PERMISSIONS.CREATE_COMPLAINT,
    PERMISSIONS.VIEW_CLUSTERS,
    PERMISSIONS.VIEW_HYPOTHESES,
    PERMISSIONS.REVIEW_HYPOTHESIS,
    PERMISSIONS.VIEW_GEOGRAPHIC,
    PERMISSIONS.VIEW_RESOLUTION_QUALITY,
    PERMISSIONS.VIEW_RECOMMENDATIONS,
    PERMISSIONS.REVIEW_RECOMMENDATION,
    PERMISSIONS.VIEW_INTERVENTIONS,
    PERMISSIONS.MANAGE_INTERVENTION,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.VIEW_TREND_ANALYSIS,
  ],
  analyst: [
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_ALL_DEPARTMENTS_DATA,
    PERMISSIONS.VIEW_COMPLAINTS,
    PERMISSIONS.VIEW_CLUSTERS,
    PERMISSIONS.VIEW_HYPOTHESES,
    PERMISSIONS.VIEW_GEOGRAPHIC,
    PERMISSIONS.VIEW_RESOLUTION_QUALITY,
    PERMISSIONS.VIEW_RECOMMENDATIONS,
    PERMISSIONS.VIEW_INTERVENTIONS,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE,
    PERMISSIONS.VIEW_TREND_ANALYSIS,
  ],
};

export function hasPermission(user: User | null | undefined, permission: Permission): boolean {
  if (!user || !user.isActive) return false;
  return ROLE_PERMISSIONS[user.role].includes(permission);
}

export function hasAnyPermission(
  user: User | null | undefined,
  permissions: Permission[],
): boolean {
  return permissions.some((p) => hasPermission(user, p));
}

/**
 * Returns the department scope that should be applied to queries for the active user.
 * Note: Frontend department scoping is only a UI convenience; backend FastAPI must enforce
 * authorization and tenant/department isolation on every request.
 */
export function getEffectiveDepartmentScope(user: User | null | undefined): string | undefined {
  if (!user) return undefined;
  if (hasPermission(user, PERMISSIONS.VIEW_ALL_DEPARTMENTS_DATA)) {
    return undefined;
  }
  return user.departmentId ?? undefined;
}
