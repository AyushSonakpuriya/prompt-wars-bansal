export type UserRole = 'system_admin' | 'department_officer' | 'analyst';

export type LanguageCode = 'hi' | 'en' | 'hinglish';

export type ComplaintStatus =
  | 'open'
  | 'in_progress'
  | 'resolved'
  | 'reopened'
  | 'escalated';

export type HypothesisReviewStatus =
  | 'pending_review'
  | 'accepted'
  | 'modified'
  | 'rejected';

export type RecommendationStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'converted_to_intervention';

export type InterventionStatus =
  | 'proposed'
  | 'under_review'
  | 'approved'
  | 'in_progress'
  | 'completed'
  | 'rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentId: string | null;
  departmentName?: string | null;
  designation: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  categories: string[];
  headOfficerName: string;
  isActive: boolean;
  assignedUserCount: number;
  createdAt: string;
}

export interface ComplaintEvent {
  id: string;
  timestamp: string;
  type:
    | 'submitted'
    | 'assigned'
    | 'status_change'
    | 'resolved'
    | 'reopened'
    | 'clustered'
    | 'note';
  title: string;
  description: string;
  actor: string;
}

export interface ResolutionRecord {
  resolvedAt: string;
  resolvedByOfficer: string;
  resolutionSummary: string;
  wasReopened: boolean;
  reopenedAt?: string | null;
  reopenReason?: string | null;
}

export interface Complaint {
  id: string;
  referenceCode: string;
  title: string;
  description: string;
  language: LanguageCode;
  departmentId: string;
  departmentName: string;
  category: string;
  locality: string;
  ward: string;
  latitude: number;
  longitude: number;
  submittedAt: string;
  updatedAt: string;
  status: ComplaintStatus;
  priority: 'low' | 'medium' | 'high';
  channel: 'Helpline 181' | 'Field Inspection' | 'Ward Office' | 'Portal Intake';
  clusterId: string | null;
  isRepeatIndicator: boolean;
  isExactDuplicate: boolean;
  duplicateOfComplaintId?: string | null;
  /** Backend-supplied semantic similarity score to cluster centroid (0-1). Null if pending analysis. */
  similarityScore: number | null;
  /** Backend-supplied repeat-risk probability (0-1). Null if not yet computed by backend. */
  repeatRiskScore: number | null;
  repeatRiskReason?: string | null;
  similarResolvedComplaintIds: string[];
  resolutionHistory: ResolutionRecord[];
  timeline: ComplaintEvent[];
}

export interface SimilarComplaintMatch {
  complaint: Complaint;
  /** Semantic similarity score from backend pgvector cosine similarity (0-1), null if unavailable */
  similarityScore: number | null;
  matchType: 'semantic_cluster_member' | 'exact_duplicate';
}

export interface ComplaintCluster {
  id: string;
  code: string;
  title: string;
  summary: string;
  departmentId: string;
  departmentName: string;
  category: string;
  complaintIds: string[];
  complaintCount: number;
  exactDuplicateCount: number;
  localities: string[];
  languageDistribution: Record<LanguageCode, number>;
  firstReportedAt: string;
  lastReportedAt: string;
  /** Backend-supplied cluster cohesion / semantic density score (0-1). Null if pending. */
  cohesionScore: number | null;
  trendDirection: 'rising' | 'stable' | 'declining';
  relatedHypothesisId: string | null;
  hotspotId: string | null;
}

export interface HypothesisAuditNote {
  id: string;
  authorName: string;
  authorRole: UserRole;
  action: HypothesisReviewStatus;
  note: string;
  timestamp: string;
}

export interface RootCauseHypothesis {
  id: string;
  code: string;
  title: string;
  hypothesisStatement: string;
  probableCause: string;
  aiExplanation: string;
  departmentId: string;
  departmentName: string;
  category: string;
  clusterId: string;
  clusterCode: string;
  affectedLocalities: string[];
  supportingComplaintIds: string[];
  supportingComplaintCount: number;
  /** Backend-supplied evidence confidence (0-1). Null if insufficient evidence. */
  confidenceScore: number | null;
  evidenceStrength: 'high' | 'moderate' | 'limited' | 'insufficient';
  reviewStatus: HypothesisReviewStatus;
  isAiGenerated: true;
  verifiedFindingNote?: string | null;
  generatedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: HypothesisAuditNote[];
  recommendationIds: string[];
}

export interface GeographicHotspot {
  id: string;
  locality: string;
  ward: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  departmentId: string;
  departmentName: string;
  complaintCount: number;
  repeatCount: number;
  topCategories: string[];
  clusterIds: string[];
  hypothesisIds: string[];
  severity: 'high' | 'medium' | 'low';
  isSimulatedCoordinates: boolean;
  lastUpdatedAt: string;
}

export interface Recommendation {
  id: string;
  code: string;
  title: string;
  suggestedAction: string;
  rationale: string;
  expectedOutcome: string | null;
  hypothesisId: string;
  hypothesisTitle: string;
  departmentId: string;
  departmentName: string;
  affectedLocality: string;
  supportingComplaintCount: number;
  status: RecommendationStatus;
  isAiGenerated: true;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
  linkedInterventionId: string | null;
}

export interface InterventionProgressUpdate {
  id: string;
  timestamp: string;
  authorName: string;
  statusAfter: InterventionStatus;
  note: string;
}

export interface InterventionMetrics {
  interventionId: string;
  hasSufficientData: boolean;
  insufficientDataReason?: string;
  baselinePeriodLabel: string;
  baselineComplaintCount: number | null;
  postPeriodLabel: string;
  postComplaintCount: number | null;
  absoluteChange: number | null;
  percentageChange: number | null;
  dailySeries: Array<{
    periodLabel: string;
    phase: 'before' | 'after';
    complaintCount: number;
  }>;
  disclaimer: string;
}

export interface Intervention {
  id: string;
  code: string;
  title: string;
  description: string;
  departmentId: string;
  departmentName: string;
  hypothesisId: string | null;
  hypothesisTitle: string | null;
  recommendationId: string | null;
  originType: 'from_ai_recommendation' | 'officer_initiated';
  location: string;
  responsibleOfficer: string;
  status: InterventionStatus;
  startDate: string;
  targetCompletionDate: string;
  actualCompletionDate: string | null;
  relatedComplaintIds: string[];
  approvedBy: string | null;
  approvedAt: string | null;
  progressUpdates: InterventionProgressUpdate[];
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsOverviewData {
  totalComplaints: number;
  openComplaints: number;
  resolvedComplaints: number;
  reopenedComplaints: number;
  repeatIssueCount: number;
  activeClusterCount: number;
  pendingHypothesesCount: number;
  activeInterventionsCount: number;
  statusDistribution: Array<{ status: string; label: string; count: number }>;
  departmentDistribution: Array<{
    departmentId: string;
    departmentName: string;
    total: number;
    repeatCount: number;
    reopenedCount: number;
  }>;
  categoryDistribution: Array<{ category: string; count: number }>;
  languageDistribution: Array<{ language: string; label: string; count: number }>;
}

export interface TrendPoint {
  date: string;
  totalComplaints: number;
  repeatComplaints: number;
  resolvedComplaints: number;
  /** Anomaly flag supplied by backend Isolation Forest / statistical check */
  isAnomalySpike: boolean;
  anomalyNote?: string | null;
}

export interface DepartmentPerformanceSummary {
  departmentId: string;
  departmentName: string;
  totalComplaints: number;
  recurringComplaints: number;
  resolvedCount: number;
  reopenedCount: number;
  avgResolutionHours: number | null;
  activeHypothesesCount: number;
  completedInterventionsCount: number;
  inProgressInterventionsCount: number;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType:
    | 'complaint'
    | 'hypothesis'
    | 'recommendation'
    | 'intervention'
    | 'user'
    | 'department'
    | 'system';
  entityId: string;
  details: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'alert';
  createdAt: string;
  read: boolean;
  targetPath: string;
  departmentId: string | null;
}

export interface SystemSettingsState {
  intelligenceMode: 'mock_demo' | 'fastapi_connected';
  apiBaseUrlConfigured: boolean;
  semanticModelName: string;
  anomalyEngineStatus: 'simulated' | 'online' | 'unavailable';
  llmExplanationEngineStatus: 'simulated' | 'online' | 'unavailable';
  defaultCityFocus: string;
  repeatRiskThresholdNote: string;
}
