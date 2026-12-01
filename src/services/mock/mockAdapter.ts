import { INDORE_LOCALITIES } from '@/constants/indore';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CLUSTERS,
  INITIAL_COMPLAINTS,
  INITIAL_DEPARTMENTS,
  INITIAL_HOTSPOTS,
  INITIAL_HYPOTHESES,
  INITIAL_INTERVENTIONS,
  INITIAL_INTERVENTION_METRICS,
  INITIAL_NOTIFICATIONS,
  INITIAL_RECOMMENDATIONS,
  INITIAL_SETTINGS,
  INITIAL_TRENDS,
  INITIAL_USERS,
} from './mockData';
import type {
  AnalyticsFilterParams,
  ApiClientContract,
  ComplaintFilterParams,
  CreateComplaintPayload,
  CreateDepartmentPayload,
  CreateInterventionPayload,
  CreateUserPayload,
  HotspotFilterParams,
  HypothesisReviewPayload,
  PaginatedResponse,
  RecommendationActionPayload,
  SimilarComplaintsRequest,
  SimilarComplaintsResponse,
  UpdateDepartmentPayload,
  UpdateInterventionStatusPayload,
  UpdateUserPayload,
} from '@/types/api';
import type {
  AnalyticsOverviewData,
  AuditLogEntry,
  Complaint,
  ComplaintCluster,
  Department,
  DepartmentPerformanceSummary,
  GeographicHotspot,
  Intervention,
  InterventionMetrics,
  NotificationItem,
  Recommendation,
  RootCauseHypothesis,
  SimilarComplaintMatch,
  SystemSettingsState,
  TrendPoint,
  User,
} from '@/types/domain';

const clone = <T>(data: T): T => JSON.parse(JSON.stringify(data)) as T;

class MockDataStore {
  complaints: Complaint[] = clone(INITIAL_COMPLAINTS);
  clusters: ComplaintCluster[] = clone(INITIAL_CLUSTERS);
  hypotheses: RootCauseHypothesis[] = clone(INITIAL_HYPOTHESES);
  hotspots: GeographicHotspot[] = clone(INITIAL_HOTSPOTS);
  recommendations: Recommendation[] = clone(INITIAL_RECOMMENDATIONS);
  interventions: Intervention[] = clone(INITIAL_INTERVENTIONS);
  interventionMetrics: Record<string, InterventionMetrics> = clone(INITIAL_INTERVENTION_METRICS);
  departments: Department[] = clone(INITIAL_DEPARTMENTS);
  users: User[] = clone(INITIAL_USERS);
  auditLogs: AuditLogEntry[] = clone(INITIAL_AUDIT_LOGS);
  notifications: NotificationItem[] = clone(INITIAL_NOTIFICATIONS);
  trends: TrendPoint[] = clone(INITIAL_TRENDS);
  settings: SystemSettingsState = clone(INITIAL_SETTINGS);
  activeActorName = 'System Demo Session';
  activeActorRole: User['role'] = 'system_admin';
}

const store = new MockDataStore();

export function setMockActorContext(actorName: string, actorRole: User['role']) {
  store.activeActorName = actorName;
  store.activeActorRole = actorRole;
}

export function findMockUserByIdentifier(identifier: string): User | null {
  const idLower = identifier.trim().toLowerCase();
  const direct = store.users.find(
    (u) =>
      u.email.toLowerCase() === idLower ||
      u.email.split('@')[0].toLowerCase() === idLower,
  );
  if (direct) return clone(direct);

  if (idLower === 'admin') return findMockUserByRole('system_admin');
  if (idLower === 'officer') return findMockUserByRole('department_officer');
  if (idLower === 'analyst') return findMockUserByRole('analyst');
  return null;
}

export function findMockUserByRole(role: User['role']): User | null {
  const found =
    store.users.find((u) => u.role === role && u.isActive) ??
    store.users.find((u) => u.role === role);
  return found ? clone(found) : null;
}

export function resetMockStore() {
  store.complaints = clone(INITIAL_COMPLAINTS);
  store.clusters = clone(INITIAL_CLUSTERS);
  store.hypotheses = clone(INITIAL_HYPOTHESES);
  store.hotspots = clone(INITIAL_HOTSPOTS);
  store.recommendations = clone(INITIAL_RECOMMENDATIONS);
  store.interventions = clone(INITIAL_INTERVENTIONS);
  store.interventionMetrics = clone(INITIAL_INTERVENTION_METRICS);
  store.departments = clone(INITIAL_DEPARTMENTS);
  store.users = clone(INITIAL_USERS);
  store.auditLogs = clone(INITIAL_AUDIT_LOGS);
  store.notifications = clone(INITIAL_NOTIFICATIONS);
  store.trends = clone(INITIAL_TRENDS);
  store.settings = clone(INITIAL_SETTINGS);
}

function appendAudit(
  action: string,
  entityType: AuditLogEntry['entityType'],
  entityId: string,
  details: string,
) {
  store.auditLogs.unshift({
    id: `AUD-${Date.now().toString().slice(-5)}`,
    timestamp: new Date().toISOString(),
    actorName: store.activeActorName,
    actorRole: store.activeActorRole,
    action,
    entityType,
    entityId,
    details,
  });
}

function delay(ms = 120, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

export const mockApiAdapter: ApiClientContract = {
  async getComplaints(params: ComplaintFilterParams = {}, signal): Promise<PaginatedResponse<Complaint>> {
    await delay(100, signal);
    let list = [...store.complaints];

    if (params.departmentId) {
      list = list.filter((c) => c.departmentId === params.departmentId);
    }
    if (params.category) {
      list = list.filter((c) => c.category === params.category);
    }
    if (params.language) {
      list = list.filter((c) => c.language === params.language);
    }
    if (params.locality) {
      list = list.filter((c) => c.locality === params.locality);
    }
    if (params.status) {
      list = list.filter((c) => c.status === params.status);
    }
    if (params.repeatOnly) {
      list = list.filter((c) => c.isRepeatIndicator || c.status === 'reopened');
    }
    if (params.dateFrom) {
      const from = new Date(params.dateFrom).getTime();
      list = list.filter((c) => new Date(c.submittedAt).getTime() >= from);
    }
    if (params.dateTo) {
      const to = new Date(params.dateTo).getTime() + 86_399_999;
      list = list.filter((c) => new Date(c.submittedAt).getTime() <= to);
    }
    if (params.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.referenceCode.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.locality.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.departmentName.toLowerCase().includes(q),
      );
    }

    const sortBy = params.sortBy ?? 'submittedAt';
    const sortOrder = params.sortOrder ?? 'desc';
    list.sort((a, b) => {
      const valA = a[sortBy];
      const valB = b[sortBy];
      const cmp = String(valA).localeCompare(String(valB));
      return sortOrder === 'asc' ? cmp : -cmp;
    });

    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 10;
    const start = (page - 1) * pageSize;

    return {
      items: clone(list.slice(start, start + pageSize)),
      total: list.length,
      page,
      pageSize,
      dataSource: 'mock',
    };
  },

  async getComplaintById(id: string, signal): Promise<Complaint> {
    await delay(80, signal);
    const found = store.complaints.find((c) => c.id === id || c.referenceCode === id);
    if (!found) {
      throw new Error(`Complaint ${id} not found.`);
    }
    return clone(found);
  },

  async createComplaint(payload: CreateComplaintPayload): Promise<Complaint> {
    await delay(150);
    const dept = store.departments.find((d) => d.id === payload.departmentId);
    const locInfo = INDORE_LOCALITIES.find((l) => l.name === payload.locality);
    const num = 1001 + store.complaints.length;
    const now = new Date().toISOString();
    const newComplaint: Complaint = {
      id: `CMP-${num}`,
      referenceCode: `IND-2026-0${890 + store.complaints.length}`,
      title: payload.title.trim(),
      description: payload.description.trim(),
      language: payload.language,
      departmentId: payload.departmentId,
      departmentName: dept?.name ?? payload.departmentId,
      category: payload.category,
      locality: payload.locality,
      ward: payload.ward || locInfo?.ward || 'Ward 01',
      latitude: locInfo?.latitude ?? 22.7196,
      longitude: locInfo?.longitude ?? 75.8577,
      submittedAt: now,
      updatedAt: now,
      status: 'open',
      priority: payload.priority,
      channel: payload.channel,
      clusterId: null,
      isRepeatIndicator: false,
      isExactDuplicate: false,
      similarityScore: null,
      repeatRiskScore: null,
      repeatRiskReason: null,
      similarResolvedComplaintIds: [],
      resolutionHistory: [],
      timeline: [
        {
          id: `EVT-${num}-1`,
          timestamp: now,
          type: 'submitted',
          title: `Internal intake logged via ${payload.channel}`,
          description: 'Record created in demo state; semantic embedding and repeat-risk scoring pending backend batch.',
          actor: store.activeActorName,
        },
      ],
    };
    store.complaints.unshift(newComplaint);
    appendAudit('CREATED_COMPLAINT_RECORD', 'complaint', newComplaint.referenceCode, `Logged internal grievance in ${newComplaint.locality}.`);
    return clone(newComplaint);
  },

  async getClusters(departmentId?: string, signal?: AbortSignal): Promise<ComplaintCluster[]> {
    await delay(90, signal);
    let list = [...store.clusters];
    if (departmentId) {
      list = list.filter((c) => c.departmentId === departmentId);
    }
    return clone(list);
  },

  async getClusterById(id: string, signal?: AbortSignal) {
    await delay(90, signal);
    const cluster = store.clusters.find((c) => c.id === id);
    if (!cluster) throw new Error(`Cluster ${id} not found.`);
    const complaints = store.complaints.filter((cmp) => cluster.complaintIds.includes(cmp.id));
    return { cluster: clone(cluster), complaints: clone(complaints) };
  },

  async findSimilarComplaints(payload: SimilarComplaintsRequest): Promise<SimilarComplaintsResponse> {
    await delay(140);
    if (payload.complaintId) {
      const target = store.complaints.find((c) => c.id === payload.complaintId);
      if (!target) return { queryId: payload.complaintId, matches: [], analysisPending: false };
      if (!target.clusterId && target.similarityScore === null) {
        return {
          queryId: target.id,
          matches: [],
          analysisPending: true,
          note: 'Semantic embedding computation pending in backend pipeline (intfloat/multilingual-e5-base).',
        };
      }
      const peers = store.complaints.filter(
        (c) => c.id !== target.id && c.clusterId && c.clusterId === target.clusterId,
      );
      const matches: SimilarComplaintMatch[] = peers.map((peer) => ({
        complaint: clone(peer),
        similarityScore: peer.similarityScore,
        matchType:
          peer.isExactDuplicate && peer.duplicateOfComplaintId === target.id
            ? 'exact_duplicate'
            : target.isExactDuplicate && target.duplicateOfComplaintId === peer.id
              ? 'exact_duplicate'
              : 'semantic_cluster_member',
      }));
      return {
        queryId: target.id,
        matches,
        analysisPending: false,
      };
    }

    // In mock mode, if querying arbitrary text without backend pgvector, return empty/pending state honestly
    return {
      matches: [],
      analysisPending: true,
      note: 'Ad-hoc text similarity requires FastAPI + pgvector embedding endpoint (/ai/similar).',
    };
  },

  async getHypotheses(departmentId?: string, signal?: AbortSignal): Promise<RootCauseHypothesis[]> {
    await delay(90, signal);
    let list = [...store.hypotheses];
    if (departmentId) {
      list = list.filter((h) => h.departmentId === departmentId);
    }
    return clone(list);
  },

  async getHypothesisById(id: string, signal?: AbortSignal): Promise<RootCauseHypothesis> {
    await delay(80, signal);
    const found = store.hypotheses.find((h) => h.id === id);
    if (!found) throw new Error(`Hypothesis ${id} not found.`);
    return clone(found);
  },

  async reviewHypothesis(id: string, payload: HypothesisReviewPayload): Promise<RootCauseHypothesis> {
    await delay(140);
    const idx = store.hypotheses.findIndex((h) => h.id === id);
    if (idx === -1) throw new Error(`Hypothesis ${id} not found.`);
    const current = store.hypotheses[idx];
    const now = new Date().toISOString();
    const updated: RootCauseHypothesis = {
      ...current,
      reviewStatus: payload.status,
      hypothesisStatement: payload.modifiedStatement?.trim() || current.hypothesisStatement,
      probableCause: payload.modifiedProbableCause?.trim() || current.probableCause,
      verifiedFindingNote:
        payload.status === 'accepted' || payload.status === 'modified'
          ? payload.note.trim() || current.verifiedFindingNote || 'Verified during officer review.'
          : null,
      reviewedAt: now,
      reviewedBy: store.activeActorName,
      reviewNotes: [
        ...current.reviewNotes,
        {
          id: `HNOTE-${Date.now().toString().slice(-5)}`,
          authorName: store.activeActorName,
          authorRole: store.activeActorRole,
          action: payload.status,
          note: payload.note.trim() || `Status updated to ${payload.status}.`,
          timestamp: now,
        },
      ],
    };
    store.hypotheses[idx] = updated;
    appendAudit(
      `HYPOTHESIS_${payload.status.toUpperCase()}`,
      'hypothesis',
      updated.id,
      `Officer review recorded (${updated.code}): ${payload.note || payload.status}`,
    );
    return clone(updated);
  },

  async getHotspots(params: HotspotFilterParams = {}, signal?: AbortSignal): Promise<GeographicHotspot[]> {
    await delay(100, signal);
    let list = [...store.hotspots];
    if (params.departmentId) {
      list = list.filter((h) => h.departmentId === params.departmentId);
    }
    if (params.locality) {
      list = list.filter((h) => h.locality === params.locality);
    }
    if (params.category) {
      list = list.filter((h) => h.topCategories.includes(params.category!));
    }
    if (params.clusterId) {
      list = list.filter((h) => h.clusterIds.includes(params.clusterId!));
    }
    if (params.dateFrom) {
      const from = new Date(params.dateFrom).getTime();
      list = list.filter((h) => new Date(h.lastUpdatedAt).getTime() >= from);
    }
    if (params.dateTo) {
      const to = new Date(params.dateTo).getTime() + 86_399_999;
      list = list.filter((h) => new Date(h.lastUpdatedAt).getTime() <= to);
    }
    return clone(list);
  },

  async getRecommendations(departmentId?: string, signal?: AbortSignal): Promise<Recommendation[]> {
    await delay(90, signal);
    let list = [...store.recommendations];
    if (departmentId) {
      list = list.filter((r) => r.departmentId === departmentId);
    }
    return clone(list);
  },

  async reviewRecommendation(id: string, payload: RecommendationActionPayload): Promise<Recommendation> {
    await delay(120);
    const idx = store.recommendations.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Recommendation ${id} not found.`);
    const now = new Date().toISOString();
    const updated: Recommendation = {
      ...store.recommendations[idx],
      status: payload.status,
      reviewedAt: now,
      reviewedBy: store.activeActorName,
      reviewNote: payload.reviewNote?.trim() || store.recommendations[idx].reviewNote,
    };
    store.recommendations[idx] = updated;
    appendAudit(
      `RECOMMENDATION_${payload.status.toUpperCase()}`,
      'recommendation',
      updated.code,
      payload.reviewNote || `Marked ${payload.status}.`,
    );
    return clone(updated);
  },

  async getInterventions(departmentId?: string, signal?: AbortSignal): Promise<Intervention[]> {
    await delay(90, signal);
    let list = [...store.interventions];
    if (departmentId) {
      list = list.filter((i) => i.departmentId === departmentId);
    }
    return clone(list);
  },

  async getInterventionById(id: string, signal?: AbortSignal): Promise<Intervention> {
    await delay(80, signal);
    const found = store.interventions.find((i) => i.id === id);
    if (!found) throw new Error(`Intervention ${id} not found.`);
    return clone(found);
  },

  async createIntervention(payload: CreateInterventionPayload): Promise<Intervention> {
    await delay(150);
    const dept = store.departments.find((d) => d.id === payload.departmentId);
    const hyp = payload.hypothesisId
      ? store.hypotheses.find((h) => h.id === payload.hypothesisId)
      : null;
    const now = new Date().toISOString();
    const num = store.interventions.length + 1;
    const id = `INT-IND-00${num}`;
    const code = `PRV-${dept?.code ?? 'GEN'}-0${num}`;

    const newItem: Intervention = {
      id,
      code,
      title: payload.title.trim(),
      description: payload.description.trim(),
      departmentId: payload.departmentId,
      departmentName: dept?.name ?? payload.departmentId,
      hypothesisId: payload.hypothesisId,
      hypothesisTitle: hyp?.title ?? null,
      recommendationId: payload.recommendationId,
      originType: payload.recommendationId ? 'from_ai_recommendation' : 'officer_initiated',
      location: payload.location.trim(),
      responsibleOfficer: payload.responsibleOfficer.trim(),
      status: 'proposed',
      startDate: payload.startDate,
      targetCompletionDate: payload.targetCompletionDate,
      actualCompletionDate: null,
      relatedComplaintIds: payload.relatedComplaintIds,
      approvedBy: null,
      approvedAt: null,
      progressUpdates: [
        {
          id: `IPU-${Date.now().toString().slice(-4)}`,
          timestamp: now,
          authorName: store.activeActorName,
          statusAfter: 'proposed',
          note: payload.recommendationId
            ? `Created from AI Recommendation ${payload.recommendationId}.`
            : 'Created directly by department officer.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    store.interventions.unshift(newItem);
    store.interventionMetrics[id] = {
      interventionId: id,
      hasSufficientData: false,
      insufficientDataReason:
        'Intervention newly created; before-and-after comparison requires completion and post-implementation observation.',
      baselinePeriodLabel: 'Prior 14 days',
      baselineComplaintCount: payload.relatedComplaintIds.length || null,
      postPeriodLabel: 'Pending execution',
      postComplaintCount: null,
      absoluteChange: null,
      percentageChange: null,
      dailySeries: [],
      disclaimer:
        'Simulated Demo State: Observed metrics cannot be calculated before intervention completion.',
    };

    if (payload.recommendationId) {
      const recIdx = store.recommendations.findIndex((r) => r.id === payload.recommendationId);
      if (recIdx !== -1) {
        store.recommendations[recIdx] = {
          ...store.recommendations[recIdx],
          status: 'converted_to_intervention',
          linkedInterventionId: id,
          reviewedAt: now,
          reviewedBy: store.activeActorName,
        };
      }
    }

    appendAudit('CREATED_INTERVENTION', 'intervention', code, `Initiated preventive intervention: ${newItem.title}`);
    return clone(newItem);
  },

  async updateInterventionStatus(
    id: string,
    payload: UpdateInterventionStatusPayload,
  ): Promise<Intervention> {
    await delay(130);
    const idx = store.interventions.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error(`Intervention ${id} not found.`);
    const current = store.interventions[idx];
    const now = new Date().toISOString();
    const actualCompletionDate =
      payload.status === 'completed'
        ? payload.actualCompletionDate || now.slice(0, 10)
        : current.actualCompletionDate;

    const updated: Intervention = {
      ...current,
      status: payload.status,
      actualCompletionDate,
      approvedBy:
        payload.status === 'approved' || payload.status === 'in_progress' || payload.status === 'completed'
          ? current.approvedBy ?? store.activeActorName
          : current.approvedBy,
      approvedAt:
        payload.status === 'approved' || payload.status === 'in_progress' || payload.status === 'completed'
          ? current.approvedAt ?? now
          : current.approvedAt,
      updatedAt: now,
      progressUpdates: [
        ...current.progressUpdates,
        {
          id: `IPU-${Date.now().toString().slice(-5)}`,
          timestamp: now,
          authorName: store.activeActorName,
          statusAfter: payload.status,
          note: payload.note.trim() || `Status updated to ${payload.status}.`,
        },
      ],
    };
    store.interventions[idx] = updated;

    // Newly completed interventions retain an honest insufficient-data state until
    // a real post-implementation observation window is aggregated by the backend.
    if (
      payload.status === 'completed' &&
      store.interventionMetrics[id] &&
      !store.interventionMetrics[id].hasSufficientData
    ) {
      store.interventionMetrics[id] = {
        ...store.interventionMetrics[id],
        postPeriodLabel: `Completed ${actualCompletionDate} (observation window pending)`,
        insufficientDataReason:
          'Intervention was just marked completed; before-and-after impact metrics require a post-completion observation window and backend aggregation.',
      };
    }

    appendAudit(
      'UPDATED_INTERVENTION',
      'intervention',
      updated.code,
      `Status changed to ${payload.status}. ${payload.note}`,
    );
    return clone(updated);
  },

  async getInterventionMetrics(id: string, signal?: AbortSignal): Promise<InterventionMetrics> {
    await delay(90, signal);
    const metrics = store.interventionMetrics[id];
    if (!metrics) {
      return {
        interventionId: id,
        hasSufficientData: false,
        insufficientDataReason: 'No measurement records available from backend yet.',
        baselinePeriodLabel: 'Unavailable',
        baselineComplaintCount: null,
        postPeriodLabel: 'Unavailable',
        postComplaintCount: null,
        absoluteChange: null,
        percentageChange: null,
        dailySeries: [],
        disclaimer: 'Measurement requires backend post-intervention aggregation.',
      };
    }
    return clone(metrics);
  },

  async getAnalyticsOverview(params: AnalyticsFilterParams = {}, signal?: AbortSignal): Promise<AnalyticsOverviewData> {
    await delay(100, signal);
    let cmps = [...store.complaints];
    let clusters = [...store.clusters];
    let hyps = [...store.hypotheses];
    let ints = [...store.interventions];

    if (params.departmentId) {
      cmps = cmps.filter((c) => c.departmentId === params.departmentId);
      clusters = clusters.filter((c) => c.departmentId === params.departmentId);
      hyps = hyps.filter((h) => h.departmentId === params.departmentId);
      ints = ints.filter((i) => i.departmentId === params.departmentId);
    }
    if (params.dateFrom) {
      const from = new Date(params.dateFrom).getTime();
      cmps = cmps.filter((c) => new Date(c.submittedAt).getTime() >= from);
    }
    if (params.dateTo) {
      const to = new Date(params.dateTo).getTime() + 86_399_999;
      cmps = cmps.filter((c) => new Date(c.submittedAt).getTime() <= to);
    }

    const statusCounts: Record<string, number> = {
      open: 0,
      in_progress: 0,
      resolved: 0,
      reopened: 0,
      escalated: 0,
    };
    const catCounts: Record<string, number> = {};
    const langCounts: Record<string, number> = { hi: 0, en: 0, hinglish: 0 };

    for (const c of cmps) {
      statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1;
      catCounts[c.category] = (catCounts[c.category] ?? 0) + 1;
      langCounts[c.language] = (langCounts[c.language] ?? 0) + 1;
    }

    const departmentDistribution = store.departments
      .filter((d) => !params.departmentId || d.id === params.departmentId)
      .map((d) => {
        const dCmps = cmps.filter((c) => c.departmentId === d.id);
        return {
          departmentId: d.id,
          departmentName: d.name,
          total: dCmps.length,
          repeatCount: dCmps.filter((c) => c.isRepeatIndicator).length,
          reopenedCount: dCmps.filter((c) => c.status === 'reopened').length,
        };
      });

    return {
      totalComplaints: cmps.length,
      openComplaints: statusCounts.open + statusCounts.in_progress + statusCounts.escalated,
      resolvedComplaints: statusCounts.resolved,
      reopenedComplaints: statusCounts.reopened,
      repeatIssueCount: cmps.filter((c) => c.isRepeatIndicator).length,
      activeClusterCount: clusters.length,
      pendingHypothesesCount: hyps.filter((h) => h.reviewStatus === 'pending_review').length,
      activeInterventionsCount: ints.filter((i) =>
        ['proposed', 'under_review', 'approved', 'in_progress'].includes(i.status),
      ).length,
      statusDistribution: [
        { status: 'open', label: 'Open', count: statusCounts.open },
        { status: 'in_progress', label: 'In Progress', count: statusCounts.in_progress },
        { status: 'resolved', label: 'Resolved', count: statusCounts.resolved },
        { status: 'reopened', label: 'Reopened', count: statusCounts.reopened },
        { status: 'escalated', label: 'Escalated', count: statusCounts.escalated },
      ],
      departmentDistribution,
      categoryDistribution: Object.entries(catCounts)
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
      languageDistribution: [
        { language: 'hi', label: 'Hindi (हिन्दी)', count: langCounts.hi },
        { language: 'en', label: 'English', count: langCounts.en },
        { language: 'hinglish', label: 'Hinglish', count: langCounts.hinglish },
      ],
    };
  },

  async getAnalyticsTrends(params: AnalyticsFilterParams = {}, signal?: AbortSignal): Promise<TrendPoint[]> {
    await delay(90, signal);
    let list = [...store.trends];
    if (params.dateFrom) {
      list = list.filter((p) => p.date >= params.dateFrom!);
    }
    if (params.dateTo) {
      list = list.filter((p) => p.date <= params.dateTo!);
    }
    if (params.departmentId) {
      const totalCount = Math.max(store.complaints.length, 1);
      const deptCount = store.complaints.filter(
        (c) => c.departmentId === params.departmentId,
      ).length;
      const factor = deptCount / totalCount;
      list = list.map((p) => ({
        ...p,
        totalComplaints: deptCount === 0 ? 0 : Math.max(1, Math.round(p.totalComplaints * factor)),
        repeatComplaints: Math.round(p.repeatComplaints * factor),
        resolvedComplaints: Math.round(p.resolvedComplaints * factor),
      }));
    }
    return clone(list);
  },

  async getDepartmentPerformance(signal?: AbortSignal): Promise<DepartmentPerformanceSummary[]> {
    await delay(100, signal);
    return store.departments.map((d) => {
      const dCmps = store.complaints.filter((c) => c.departmentId === d.id);
      const dHyps = store.hypotheses.filter((h) => h.departmentId === d.id);
      const dInts = store.interventions.filter((i) => i.departmentId === d.id);
      const durationsHours: number[] = [];
      for (const cmp of dCmps) {
        if (cmp.resolutionHistory.length > 0) {
          const submittedMs = new Date(cmp.submittedAt).getTime();
          const resolvedMs = new Date(cmp.resolutionHistory[0].resolvedAt).getTime();
          if (!Number.isNaN(submittedMs) && !Number.isNaN(resolvedMs) && resolvedMs >= submittedMs) {
            durationsHours.push((resolvedMs - submittedMs) / 3_600_000);
          }
        }
      }
      const avgResolutionHours =
        durationsHours.length > 0
          ? Number(
            (durationsHours.reduce((sum, h) => sum + h, 0) / durationsHours.length).toFixed(1),
          )
          : null;
      return {
        departmentId: d.id,
        departmentName: d.name,
        totalComplaints: dCmps.length,
        recurringComplaints: dCmps.filter((c) => c.isRepeatIndicator).length,
        resolvedCount: dCmps.filter((c) => c.status === 'resolved').length,
        reopenedCount: dCmps.filter((c) => c.status === 'reopened').length,
        avgResolutionHours,
        activeHypothesesCount: dHyps.filter((h) => h.reviewStatus !== 'rejected').length,
        completedInterventionsCount: dInts.filter((i) => i.status === 'completed').length,
        inProgressInterventionsCount: dInts.filter((i) =>
          ['approved', 'in_progress', 'under_review', 'proposed'].includes(i.status),
        ).length,
      };
    });
  },

  async getDepartments(signal?: AbortSignal): Promise<Department[]> {
    await delay(80, signal);
    return clone(store.departments);
  },

  async createDepartment(payload: CreateDepartmentPayload): Promise<Department> {
    await delay(130);
    const id = `DEPT-${payload.code.toUpperCase().replace(/[^A-Z0-9]/g, '')}`;
    const dept: Department = {
      id,
      code: payload.code.toUpperCase(),
      name: payload.name.trim(),
      description: payload.description.trim(),
      categories: payload.categories,
      headOfficerName: payload.headOfficerName.trim(),
      isActive: true,
      assignedUserCount: 0,
      createdAt: new Date().toISOString(),
    };
    store.departments.push(dept);
    appendAudit('CREATED_DEPARTMENT', 'department', dept.id, `Created department ${dept.name}.`);
    return clone(dept);
  },

  async updateDepartment(id: string, payload: UpdateDepartmentPayload): Promise<Department> {
    await delay(120);
    const idx = store.departments.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error(`Department ${id} not found.`);
    store.departments[idx] = { ...store.departments[idx], ...payload };
    appendAudit('UPDATED_DEPARTMENT', 'department', id, `Updated department settings for ${store.departments[idx].name}.`);
    return clone(store.departments[idx]);
  },

  async getUsers(signal?: AbortSignal): Promise<User[]> {
    await delay(80, signal);
    return clone(store.users);
  },

  async createUser(payload: CreateUserPayload): Promise<User> {
    await delay(130);
    const dept = payload.departmentId
      ? store.departments.find((d) => d.id === payload.departmentId)
      : null;
    const newUser: User = {
      id: `USR-${Date.now().toString().slice(-5)}`,
      name: payload.name.trim(),
      email: payload.email.trim().toLowerCase(),
      role: payload.role,
      departmentId: payload.role === 'department_officer' ? payload.departmentId : null,
      departmentName: payload.role === 'department_officer' ? dept?.name ?? null : null,
      designation: payload.designation.trim(),
      isActive: true,
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
    };
    store.users.unshift(newUser);
    appendAudit('CREATED_USER', 'user', newUser.id, `Created account ${newUser.email} with role ${newUser.role}.`);
    return clone(newUser);
  },

  async updateUser(id: string, payload: UpdateUserPayload): Promise<User> {
    await delay(120);
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx === -1) throw new Error(`User ${id} not found.`);
    const current = store.users[idx];
    const nextRole = payload.role ?? current.role;
    const nextDeptId =
      nextRole === 'department_officer'
        ? payload.departmentId !== undefined
          ? payload.departmentId
          : current.departmentId
        : null;
    const dept = nextDeptId ? store.departments.find((d) => d.id === nextDeptId) : null;

    store.users[idx] = {
      ...current,
      ...payload,
      role: nextRole,
      departmentId: nextDeptId,
      departmentName: dept?.name ?? null,
    };
    appendAudit(
      'UPDATED_USER',
      'user',
      id,
      `Updated user ${store.users[idx].email} (active=${String(store.users[idx].isActive)}, role=${store.users[idx].role}).`,
    );
    return clone(store.users[idx]);
  },

  async getAuditLogs(signal?: AbortSignal): Promise<AuditLogEntry[]> {
    await delay(80, signal);
    return clone(store.auditLogs);
  },

  async getNotifications(departmentId?: string | null, signal?: AbortSignal): Promise<NotificationItem[]> {
    await delay(60, signal);
    let list = [...store.notifications];
    if (departmentId) {
      list = list.filter((n) => n.departmentId === departmentId || n.departmentId === null);
    }
    return clone(list);
  },

  async getSettings(signal?: AbortSignal): Promise<SystemSettingsState> {
    await delay(60, signal);
    return clone(store.settings);
  },
};
