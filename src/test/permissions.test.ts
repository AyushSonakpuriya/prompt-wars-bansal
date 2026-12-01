import { describe, expect, it } from 'vitest';
import {
  getEffectiveDepartmentScope,
  hasPermission,
  PERMISSIONS,
} from '@/app/permissions/permissions';
import {
  INITIAL_CLUSTERS,
  INITIAL_COMPLAINTS,
  INITIAL_HYPOTHESES,
  INITIAL_INTERVENTIONS,
  INITIAL_RECOMMENDATIONS,
  INITIAL_USERS,
} from '@/services/mock/mockData';

describe('Centralized Permission Architecture', () => {
  const admin = INITIAL_USERS.find((u) => u.role === 'system_admin')!;
  const officer = INITIAL_USERS.find((u) => u.role === 'department_officer' && u.isActive)!;
  const analyst = INITIAL_USERS.find((u) => u.role === 'analyst')!;
  const inactiveUser = INITIAL_USERS.find((u) => !u.isActive)!;

  it('grants admin permissions only to active system_admin', () => {
    expect(hasPermission(admin, PERMISSIONS.MANAGE_USERS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.MANAGE_DEPARTMENTS)).toBe(true);
    expect(hasPermission(admin, PERMISSIONS.VIEW_AUDIT_LOGS)).toBe(true);

    expect(hasPermission(officer, PERMISSIONS.MANAGE_USERS)).toBe(false);
    expect(hasPermission(officer, PERMISSIONS.VIEW_DEPARTMENT_PERFORMANCE)).toBe(false);
    expect(hasPermission(analyst, PERMISSIONS.MANAGE_USERS)).toBe(false);
    expect(hasPermission(analyst, PERMISSIONS.REVIEW_HYPOTHESIS)).toBe(false);
  });

  it('denies all permissions to inactive accounts and null users', () => {
    expect(hasPermission(inactiveUser, PERMISSIONS.VIEW_DASHBOARD)).toBe(false);
    expect(hasPermission(null, PERMISSIONS.VIEW_DASHBOARD)).toBe(false);
  });

  it('applies department scope only to department officers', () => {
    expect(getEffectiveDepartmentScope(admin)).toBeUndefined();
    expect(getEffectiveDepartmentScope(analyst)).toBeUndefined();
    expect(getEffectiveDepartmentScope(officer)).toBe('DEPT-WATER');
  });
});

describe('Mock Dataset Referential Integrity', () => {
  it('links clusters, hypotheses, recommendations, and interventions consistently', () => {
    const complaintIds = new Set(INITIAL_COMPLAINTS.map((c) => c.id));
    const clusterIds = new Set(INITIAL_CLUSTERS.map((c) => c.id));
    const hypothesisIds = new Set(INITIAL_HYPOTHESES.map((h) => h.id));

    for (const cluster of INITIAL_CLUSTERS) {
      for (const cid of cluster.complaintIds) {
        expect(complaintIds.has(cid)).toBe(true);
      }
    }

    for (const hyp of INITIAL_HYPOTHESES) {
      expect(clusterIds.has(hyp.clusterId)).toBe(true);
      for (const cid of hyp.supportingComplaintIds) {
        expect(complaintIds.has(cid)).toBe(true);
      }
    }

    for (const rec of INITIAL_RECOMMENDATIONS) {
      expect(hypothesisIds.has(rec.hypothesisId)).toBe(true);
    }

    for (const iv of INITIAL_INTERVENTIONS) {
      if (iv.hypothesisId) {
        expect(hypothesisIds.has(iv.hypothesisId)).toBe(true);
      }
    }
  });
});
