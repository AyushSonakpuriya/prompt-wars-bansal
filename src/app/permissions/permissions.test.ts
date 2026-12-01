import { describe, expect, it } from 'vitest';
import {
  getEffectiveDepartmentScope,
  hasPermission,
  PERMISSIONS,
} from './permissions';
import type { User } from '@/types/domain';

const makeUser = (overrides: Partial<User>): User => ({
  id: 'USR-1',
  name: 'Test Official',
  email: 'test@indore-gie.gov.in',
  role: 'department_officer',
  departmentId: 'DEPT-WATER',
  departmentName: 'Water Supply & Narmada Pipeline',
  designation: 'Officer',
  isActive: true,
  lastLoginAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('Centralized permissions & department scope', () => {
  it('grants system_admin administrative and cross-department permissions', () => {
    const admin = makeUser({ role: 'system_admin', departmentId: null });
    expect(hasPermission(admin, PERMISSIONS.MANAGE_USERS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.MANAGE_DEPARTMENTS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.VIEW_AUDIT_LOGS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.MANAGE_SETTINGS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.VIEW_ALL_DEPARTMENTS_DATA)).toBe(true);
    expect(getEffectiveDepartmentScope(admin)).toBeUndefined();
  });

  it('scopes department_officer to their assigned department and denies admin actions', () => {
    const officer = makeUser({ role: 'department_officer', departmentId: 'DEPT-WATER' });
    expect(hasPermission(officer, PERMISSIONS.REVIEW_HYPOTHESIS)).toBe(true);
    expect(hasPermission(officer, PERMISSIONS.MANAGE_INTERVENTION)).toBe(true);
    expect(hasPermission(officer, PERMISSIONS.VIEW_ALL_DEPARTMENTS_DATA)).toBe(false);
    expect(hasPermission(officer, PERMISSIONS.MANAGE_USERS)).toBe(false);
    expect(hasPermission(officer, PERMISSIONS.MANAGE_DEPARTMENTS)).toBe(false);
    expect(hasPermission(officer, PERMISSIONS.MANAGE_SETTINGS)).toBe(false);
    expect(getEffectiveDepartmentScope(officer)).toBe('DEPT-WATER');
  });

  it('grants analyst cross-department analytics without admin or hypothesis-mutation permissions', () => {
    const analyst = makeUser({ role: 'analyst', departmentId: null });
    expect(hasPermission(analyst, PERMISSIONS.VIEW_ALL_DEPARTMENTS_DATA)).toBe(true);
    expect(hasPermission(analyst, PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE)).toBe(true);
    expect(hasPermission(analyst, PERMISSIONS.VIEW_TREND_ANALYSIS)).toBe(true);
    expect(hasPermission(analyst, PERMISSIONS.MANAGE_USERS)).toBe(false);
    expect(hasPermission(analyst, PERMISSIONS.REVIEW_HYPOTHESIS)).toBe(false);
    expect(hasPermission(analyst, PERMISSIONS.MANAGE_INTERVENTION)).toBe(false);
    expect(getEffectiveDepartmentScope(analyst)).toBeUndefined();
  });

  it('denies all permissions for inactive or null users', () => {
    const inactiveAdmin = makeUser({ role: 'system_admin', isActive: false });
    expect(hasPermission(inactiveAdmin, PERMISSIONS.VIEW_DASHBOARD)).toBe(false);
    expect(hasPermission(null, PERMISSIONS.VIEW_DASHBOARD)).toBe(false);
  });
});
