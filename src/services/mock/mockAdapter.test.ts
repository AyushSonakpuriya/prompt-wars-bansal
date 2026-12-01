import { beforeEach, describe, expect, it } from 'vitest';
import { mockApiAdapter, resetMockStore, setMockActorContext } from './mockAdapter';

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
});
