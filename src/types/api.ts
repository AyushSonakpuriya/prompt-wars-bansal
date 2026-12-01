import type {
  AnalyticsOverviewData,
  AuditLogEntry,
  Complaint,
  ComplaintCluster,
  ComplaintStatus,
  Department,
  DepartmentPerformanceSummary,
  GeographicHotspot,
  HypothesisReviewStatus,
  Intervention,
  InterventionMetrics,
  InterventionStatus,
  LanguageCode,
  NotificationItem,
  Recommendation,
  RecommendationStatus,
  RootCauseHypothesis,
  SimilarComplaintMatch,
  SystemSettingsState,
  TrendPoint,
  User,
  UserRole,
} from './domain';

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  dataSource: 'mock' | 'api';
}

export interface ComplaintFilterParams {
  search?: string;
  departmentId?: string;
  category?: string;
  language?: LanguageCode | '';
  locality?: string;
  status?: ComplaintStatus | '';
  repeatOnly?: boolean;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'submittedAt' | 'status' | 'departmentName' | 'locality';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  language: LanguageCode;
  departmentId: string;
  category: string;
  locality: string;
  ward: string;
  priority: 'low' | 'medium' | 'high';
  channel: Complaint['channel'];
}

export interface SimilarComplaintsRequest {
  complaintId?: string;
  text?: string;
  departmentId?: string;
  limit?: number;
}

export interface SimilarComplaintsResponse {
  queryId?: string;
  matches: SimilarComplaintMatch[];
  analysisPending: boolean;
  note?: string;
}

export interface HypothesisReviewPayload {
  status: HypothesisReviewStatus;
  note: string;
  modifiedStatement?: string;
  modifiedProbableCause?: string;
}

export interface RecommendationActionPayload {
  status: RecommendationStatus;
  reviewNote?: string;
}

export interface CreateInterventionPayload {
  title: string;
  description: string;
  departmentId: string;
  hypothesisId: string | null;
  recommendationId: string | null;
  location: string;
  responsibleOfficer: string;
  startDate: string;
  targetCompletionDate: string;
  relatedComplaintIds: string[];
}

export interface UpdateInterventionStatusPayload {
  status: InterventionStatus;
  note: string;
  actualCompletionDate?: string | null;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  role: UserRole;
  departmentId: string | null;
  designation: string;
}

export interface UpdateUserPayload {
  name?: string;
  role?: UserRole;
  departmentId?: string | null;
  designation?: string;
  isActive?: boolean;
}

export interface CreateDepartmentPayload {
  code: string;
  name: string;
  description: string;
  categories: string[];
  headOfficerName: string;
}

export interface UpdateDepartmentPayload {
  name?: string;
  description?: string;
  categories?: string[];
  headOfficerName?: string;
  isActive?: boolean;
}

export interface AnalyticsFilterParams {
  departmentId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface HotspotFilterParams {
  departmentId?: string;
  category?: string;
  locality?: string;
  clusterId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface LoginCredentials {
  identifier: string;
  password: string;
}

export interface AuthSession {
  user: User;
  token: string;
  isMockSession: boolean;
}

export interface ApiClientContract {
  getComplaints: (params?: ComplaintFilterParams, signal?: AbortSignal) => Promise<PaginatedResponse<Complaint>>;
  getComplaintById: (id: string, signal?: AbortSignal) => Promise<Complaint>;
  createComplaint: (payload: CreateComplaintPayload) => Promise<Complaint>;
  getClusters: (departmentId?: string, signal?: AbortSignal) => Promise<ComplaintCluster[]>;
  getClusterById: (id: string, signal?: AbortSignal) => Promise<{ cluster: ComplaintCluster; complaints: Complaint[] }>;
  findSimilarComplaints: (payload: SimilarComplaintsRequest) => Promise<SimilarComplaintsResponse>;
  getHypotheses: (departmentId?: string, signal?: AbortSignal) => Promise<RootCauseHypothesis[]>;
  getHypothesisById: (id: string, signal?: AbortSignal) => Promise<RootCauseHypothesis>;
  reviewHypothesis: (id: string, payload: HypothesisReviewPayload) => Promise<RootCauseHypothesis>;
  getHotspots: (params?: HotspotFilterParams, signal?: AbortSignal) => Promise<GeographicHotspot[]>;
  getRecommendations: (departmentId?: string, signal?: AbortSignal) => Promise<Recommendation[]>;
  reviewRecommendation: (id: string, payload: RecommendationActionPayload) => Promise<Recommendation>;
  getInterventions: (departmentId?: string, signal?: AbortSignal) => Promise<Intervention[]>;
  getInterventionById: (id: string, signal?: AbortSignal) => Promise<Intervention>;
  createIntervention: (payload: CreateInterventionPayload) => Promise<Intervention>;
  updateInterventionStatus: (id: string, payload: UpdateInterventionStatusPayload) => Promise<Intervention>;
  getInterventionMetrics: (id: string, signal?: AbortSignal) => Promise<InterventionMetrics>;
  getAnalyticsOverview: (params?: AnalyticsFilterParams, signal?: AbortSignal) => Promise<AnalyticsOverviewData>;
  getAnalyticsTrends: (params?: AnalyticsFilterParams, signal?: AbortSignal) => Promise<TrendPoint[]>;
  getDepartmentPerformance: (signal?: AbortSignal) => Promise<DepartmentPerformanceSummary[]>;
  getDepartments: (signal?: AbortSignal) => Promise<Department[]>;
  createDepartment: (payload: CreateDepartmentPayload) => Promise<Department>;
  updateDepartment: (id: string, payload: UpdateDepartmentPayload) => Promise<Department>;
  getUsers: (signal?: AbortSignal) => Promise<User[]>;
  createUser: (payload: CreateUserPayload) => Promise<User>;
  updateUser: (id: string, payload: UpdateUserPayload) => Promise<User>;
  getAuditLogs: (signal?: AbortSignal) => Promise<AuditLogEntry[]>;
  getNotifications: (departmentId?: string | null, signal?: AbortSignal) => Promise<NotificationItem[]>;
  getSettings: (signal?: AbortSignal) => Promise<SystemSettingsState>;
}
