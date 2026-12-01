import { beforeEach, describe, expect, it } from 'vitest';
import { mockApiAdapter, resetMockStore, setMockActorContext } from './mockAdapter';
import { authenticateDemoUser } from '@/services/auth/authService';

describe('Mock API adapter data integrity & multilingual intelligence', () => {
  beforeEach(() => {
    resetMockStore();
    setMockActorContext('Er. Rajeshwar Kulkarni', 'department_officer');
  });

  it('preserves and searches Hindi, English, and Hinglish complaint records', async () => {
    const hindiRes = await mockApiAdapter.getComplaints({ search: 'पानी नहीं आ रहा' });
    expect(hindiRes.items.some((c) => c.language === 'hi')).toBe(true);

    const engRes = await mockApiAdapter.getComplaints({ search: 'No water supply' });
    expect(engRes.items.some((c) => c.language === 'en')).toBe(true);

    const hinglishRes = await mockApiAdapter.getComplaints({ search: 'paani nahi aa raha' });
    expect(hinglishRes.items.some((c) => c.language === 'hinglish')).toBe(true);
  });

  it('maintains consistent entity linkage from cluster -> hypothesis -> recommendation -> intervention', async () => {
    const { cluster, complaints } = await mockApiAdapter.getClusterById('CLU-IND-001');
    expect(complaints.length).toBeGreaterThanOrEqual(3);
    expect(cluster.relatedHypothesisId).toBeTruthy();

    const hyp = await mockApiAdapter.getHypothesisById(cluster.relatedHypothesisId!);
    expect(hyp.clusterId).toBe(cluster.id);
    expect(hyp.supportingComplaintCount).toBeGreaterThan(0);

    const recs = await mockApiAdapter.getRecommendations(hyp.departmentId);
    const linkedRec = recs.find((r) => r.hypothesisId === hyp.id);
    expect(linkedRec).toBeDefined();
  });

  it('does not fabricate repeat-risk or similarity scores for unanalyzed complaints', async () => {
    const created = await mockApiAdapter.createComplaint({
      title: 'Test unanalyzed grievance',
      description: 'Water pipeline cap loose near Pardesipura lane.',
      language: 'en',
      departmentId: 'DEPT-WATER',
      category: 'Pipeline Leakage',
      locality: 'Pardesipura',
      ward: 'Ward 24',
      priority: 'medium',
      channel: 'Portal Intake',
    });

    expect(created.similarityScore).toBeNull();
    expect(created.repeatRiskScore).toBeNull();
    expect(created.clusterId).toBeNull();

    const simRes = await mockApiAdapter.findSimilarComplaints({ complaintId: created.id });
    expect(simRes.analysisPending).toBe(true);
    expect(simRes.matches).toHaveLength(0);
  });

  it('records hypothesis review feedback and logs an audit entry', async () => {
    const updated = await mockApiAdapter.reviewHypothesis('HYP-IND-001', {
      status: 'accepted',
      note: 'Confirmed air-release valve fault during morning field inspection.',
    });
    expect(updated.reviewStatus).toBe('accepted');
    expect(updated.reviewNotes[0].note).toContain('air-release valve fault');

    const logs = await mockApiAdapter.getAuditLogs();
    expect(logs[0].entityId).toBe('HYP-IND-001');
  });

  it('returns sufficient before-after metrics for completed INT-IND-003 and insufficient state for active INT-IND-002', async () => {
    const completedMetrics = await mockApiAdapter.getInterventionMetrics('INT-IND-003');
    expect(completedMetrics.hasSufficientData).toBe(true);
    expect(completedMetrics.baselineComplaintCount).not.toBeNull();
    expect(completedMetrics.postComplaintCount).not.toBeNull();

    const activeMetrics = await mockApiAdapter.getInterventionMetrics('INT-IND-002');
    expect(activeMetrics.hasSufficientData).toBe(false);
    expect(activeMetrics.postComplaintCount).toBeNull();
  });

  it('syncs newly created and deactivated user accounts with demo authentication', async () => {
    const created = await mockApiAdapter.createUser({
      name: 'New Zone Engineer',
      email: 'new.zone@indore-gie.gov.in',
      role: 'department_officer',
      departmentId: 'DEPT-WATER',
      designation: 'Assistant Engineer',
    });

    const session = await authenticateDemoUser({
      identifier: created.email,
      password: 'password123',
    });
    expect(session.user.id).toBe(created.id);

    await mockApiAdapter.updateUser(created.id, { isActive: false });
    await expect(
      authenticateDemoUser({ identifier: created.email, password: 'password123' }),
    ).rejects.toThrow(/deactivated/i);
  });

  it('does not fabricate post-intervention metrics when completing a pending intervention', async () => {
    await mockApiAdapter.updateInterventionStatus('INT-IND-001', {
      status: 'completed',
      note: 'Completed physical valve calibration.',
      actualCompletionDate: '2026-12-01',
    });
    const metrics = await mockApiAdapter.getInterventionMetrics('INT-IND-001');
    expect(metrics.hasSufficientData).toBe(false);
    expect(metrics.postComplaintCount).toBeNull();
  });
});
