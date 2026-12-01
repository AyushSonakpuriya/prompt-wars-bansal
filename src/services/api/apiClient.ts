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
  SystemSettingsState,
  TrendPoint,
  User,
} from '@/types/domain';

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

let authTokenProvider: () => string | null = () => null;
let unauthorizedHandler: () => void = () => {};

const DEFAULT_TIMEOUT_MS = 15_000;

export function registerAuthTokenProvider(provider: () => string | null) {
  authTokenProvider = provider;
}

export function registerUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function createRestApiClient(baseUrl: string): ApiClientContract {
  const cleanBase = baseUrl.replace(/\/+$/, '');

  async function request<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const token = authTokenProvider();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const externalSignal = options.signal;
    if (externalSignal?.aborted) {
      controller.abort(externalSignal.reason);
    }
    const onExternalAbort = () => controller.abort(externalSignal?.reason);
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    const timeoutId = setTimeout(() => {
      controller.abort(new DOMException('Request timed out', 'TimeoutError'));
    }, DEFAULT_TIMEOUT_MS);

    let res: Response;
    try {
      res = await fetch(`${cleanBase}${path}`, {
        ...options,
        signal: controller.signal,
        headers,
      });
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }

    if (!res.ok) {
      if (res.status === 401) {
        unauthorizedHandler();
      }
      let detail = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as { detail?: string; message?: string };
        detail = body.detail || body.message || detail;
      } catch {
        // Ignore JSON parse errors on non-JSON error responses
      }
      throw new ApiRequestError(detail, res.status);
    }

    return (await res.json()) as T;
  }

  return {
    getComplaints(params: ComplaintFilterParams = {}, signal?: AbortSignal) {
      return request<PaginatedResponse<Complaint>>(
        `/complaints${buildQuery(params as Record<string, string | number | boolean | undefined>)}`,
        { signal },
      );
    },
    getComplaintById(id: string, signal?: AbortSignal) {
      return request<Complaint>(`/complaints/${encodeURIComponent(id)}`, { signal });
    },
    createComplaint(payload: CreateComplaintPayload) {
      return request<Complaint>('/complaints', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    getClusters(departmentId?: string, signal?: AbortSignal) {
      return request<ComplaintCluster[]>(
        `/clusters${buildQuery({ departmentId })}`,
        { signal },
      );
    },
    getClusterById(id: string, signal?: AbortSignal) {
      return request<{ cluster: ComplaintCluster; complaints: Complaint[] }>(
        `/clusters/${encodeURIComponent(id)}`,
        { signal },
      );
    },
    findSimilarComplaints(payload: SimilarComplaintsRequest) {
      return request<SimilarComplaintsResponse>('/ai/similar', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    getHypotheses(departmentId?: string, signal?: AbortSignal) {
      return request<RootCauseHypothesis[]>(
        `/hypotheses${buildQuery({ departmentId })}`,
        { signal },
      );
    },
    getHypothesisById(id: string, signal?: AbortSignal) {
      return request<RootCauseHypothesis>(`/hypotheses/${encodeURIComponent(id)}`, { signal });
    },
    reviewHypothesis(id: string, payload: HypothesisReviewPayload) {
      return request<RootCauseHypothesis>(`/hypotheses/${encodeURIComponent(id)}/review`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    getHotspots(params: HotspotFilterParams = {}, signal?: AbortSignal) {
      return request<GeographicHotspot[]>(
        `/analytics/hotspots${buildQuery(params as Record<string, string | undefined>)}`,
        { signal },
      );
    },
    getRecommendations(departmentId?: string, signal?: AbortSignal) {
      return request<Recommendation[]>(
        `/recommendations${buildQuery({ departmentId })}`,
        { signal },
      );
    },
    reviewRecommendation(id: string, payload: RecommendationActionPayload) {
      return request<Recommendation>(`/recommendations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    getInterventions(departmentId?: string, signal?: AbortSignal) {
      return request<Intervention[]>(
        `/interventions${buildQuery({ departmentId })}`,
        { signal },
      );
    },
    getInterventionById(id: string, signal?: AbortSignal) {
      return request<Intervention>(`/interventions/${encodeURIComponent(id)}`, { signal });
    },
    createIntervention(payload: CreateInterventionPayload) {
      return request<Intervention>('/interventions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    updateInterventionStatus(id: string, payload: UpdateInterventionStatusPayload) {
      return request<Intervention>(`/interventions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    getInterventionMetrics(id: string, signal?: AbortSignal) {
      return request<InterventionMetrics>(
        `/interventions/${encodeURIComponent(id)}/metrics`,
        { signal },
      );
    },
    getAnalyticsOverview(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
      return request<AnalyticsOverviewData>(
        `/analytics/overview${buildQuery(params as Record<string, string | undefined>)}`,
        { signal },
      );
    },
    getAnalyticsTrends(params: AnalyticsFilterParams = {}, signal?: AbortSignal) {
      return request<TrendPoint[]>(
        `/analytics/trends${buildQuery(params as Record<string, string | undefined>)}`,
        { signal },
      );
    },
    getDepartmentPerformance(signal?: AbortSignal) {
      return request<DepartmentPerformanceSummary[]>('/analytics/departments', { signal });
    },
    getDepartments(signal?: AbortSignal) {
      return request<Department[]>('/departments', { signal });
    },
    createDepartment(payload: CreateDepartmentPayload) {
      return request<Department>('/departments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    updateDepartment(id: string, payload: UpdateDepartmentPayload) {
      return request<Department>(`/departments/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    getUsers(signal?: AbortSignal) {
      return request<User[]>('/users', { signal });
    },
    createUser(payload: CreateUserPayload) {
      return request<User>('/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    updateUser(id: string, payload: UpdateUserPayload) {
      return request<User>(`/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    },
    getAuditLogs(signal?: AbortSignal) {
      return request<AuditLogEntry[]>('/audit-logs', { signal });
    },
    getNotifications(departmentId?: string | null, signal?: AbortSignal) {
      return request<NotificationItem[]>(
        `/notifications${buildQuery({ departmentId: departmentId ?? undefined })}`,
        { signal },
      );
    },
    getSettings(signal?: AbortSignal) {
      return request<SystemSettingsState>('/settings', { signal });
    },
  };
}
