from datetime import datetime
from typing import Literal

from pydantic import EmailStr, Field

from app.schemas.base import CamelModel

UserRole = Literal["system_admin", "department_officer", "analyst"]
LanguageCode = Literal["hi", "en", "hinglish"]
ComplaintStatus = Literal["open", "in_progress", "resolved", "reopened", "escalated"]
ComplaintPriority = Literal["low", "medium", "high"]
ComplaintChannel = Literal["Helpline 181", "Field Inspection", "Ward Office", "Portal Intake"]
HypothesisReviewStatus = Literal["pending_review", "accepted", "modified", "rejected"]
RecommendationStatus = Literal[
    "pending_review", "approved", "rejected", "converted_to_intervention"
]
InterventionStatus = Literal[
    "proposed", "under_review", "approved", "in_progress", "completed", "rejected"
]


class DepartmentOut(CamelModel):
    id: str
    code: str
    name: str
    description: str
    categories: list[str]
    head_officer_name: str
    is_active: bool
    assigned_user_count: int
    created_at: datetime


class UserOut(CamelModel):
    id: str
    name: str
    email: EmailStr
    role: UserRole
    department_id: str | None = None
    department_name: str | None = None
    designation: str
    is_active: bool
    last_login_at: datetime | None = None
    created_at: datetime


class LocationOut(CamelModel):
    id: str
    locality: str
    ward: str
    zone: str
    latitude: float
    longitude: float
    created_at: datetime


class ComplaintEventSchema(CamelModel):
    id: str
    timestamp: datetime
    type: Literal[
        "submitted",
        "assigned",
        "status_change",
        "resolved",
        "reopened",
        "clustered",
        "note",
    ]
    title: str
    description: str
    actor: str


class ResolutionRecordSchema(CamelModel):
    resolved_at: datetime
    resolved_by_officer: str
    resolution_summary: str
    was_reopened: bool
    reopened_at: datetime | None = None
    reopen_reason: str | None = None


class ComplaintOut(CamelModel):
    id: str
    reference_code: str
    title: str
    description: str
    language: LanguageCode
    department_id: str
    department_name: str
    category: str
    locality: str
    ward: str
    latitude: float
    longitude: float
    submitted_at: datetime
    updated_at: datetime
    status: ComplaintStatus
    priority: ComplaintPriority
    channel: ComplaintChannel
    cluster_id: str | None = None
    is_repeat_indicator: bool
    is_exact_duplicate: bool
    duplicate_of_complaint_id: str | None = None
    similarity_score: float | None = None
    repeat_risk_score: float | None = None
    repeat_risk_reason: str | None = None
    similar_resolved_complaint_ids: list[str] = Field(default_factory=list)
    resolution_history: list[ResolutionRecordSchema] = Field(default_factory=list)
    timeline: list[ComplaintEventSchema] = Field(default_factory=list)


class SimilarComplaintMatchOut(CamelModel):
    complaint: ComplaintOut
    similarity_score: float | None = None
    match_type: Literal["semantic_cluster_member", "exact_duplicate"]


class ComplaintClusterOut(CamelModel):
    id: str
    code: str
    title: str
    summary: str
    department_id: str
    department_name: str
    category: str
    complaint_ids: list[str]
    complaint_count: int
    exact_duplicate_count: int
    localities: list[str]
    language_distribution: dict[LanguageCode, int]
    first_reported_at: datetime
    last_reported_at: datetime
    cohesion_score: float | None = None
    trend_direction: Literal["rising", "stable", "declining"]
    related_hypothesis_id: str | None = None
    hotspot_id: str | None = None


class HypothesisAuditNoteSchema(CamelModel):
    id: str
    author_name: str
    author_role: UserRole
    action: HypothesisReviewStatus
    note: str
    timestamp: datetime


class RootCauseHypothesisOut(CamelModel):
    id: str
    code: str
    title: str
    hypothesis_statement: str
    probable_cause: str
    ai_explanation: str
    department_id: str
    department_name: str
    category: str
    cluster_id: str
    cluster_code: str
    affected_localities: list[str]
    supporting_complaint_ids: list[str]
    supporting_complaint_count: int
    confidence_score: float | None = None
    evidence_strength: Literal["high", "moderate", "limited", "insufficient"]
    review_status: HypothesisReviewStatus
    is_ai_generated: bool = True
    verified_finding_note: str | None = None
    generated_at: datetime
    reviewed_at: datetime | None = None
    reviewed_by: str | None = None
    review_notes: list[HypothesisAuditNoteSchema] = Field(default_factory=list)
    recommendation_ids: list[str] = Field(default_factory=list)


class GeographicHotspotOut(CamelModel):
    id: str
    locality: str
    ward: str
    latitude: float
    longitude: float
    radius_meters: int
    department_id: str
    department_name: str
    complaint_count: int
    repeat_count: int
    top_categories: list[str]
    cluster_ids: list[str]
    hypothesis_ids: list[str]
    severity: Literal["high", "medium", "low"]
    is_simulated_coordinates: bool
    last_updated_at: datetime


class RecommendationOut(CamelModel):
    id: str
    code: str
    title: str
    suggested_action: str
    rationale: str
    expected_outcome: str | None = None
    hypothesis_id: str
    hypothesis_title: str
    department_id: str
    department_name: str
    affected_locality: str
    supporting_complaint_count: int
    status: RecommendationStatus
    is_ai_generated: bool = True
    created_at: datetime
    reviewed_at: datetime | None = None
    reviewed_by: str | None = None
    review_note: str | None = None
    linked_intervention_id: str | None = None


class InterventionProgressUpdateSchema(CamelModel):
    id: str
    timestamp: datetime
    author_name: str
    status_after: InterventionStatus
    note: str


class InterventionDailySeriesPoint(CamelModel):
    period_label: str
    phase: Literal["before", "after"]
    complaint_count: int


class InterventionMetricsOut(CamelModel):
    intervention_id: str
    has_sufficient_data: bool
    insufficient_data_reason: str | None = None
    baseline_period_label: str
    baseline_complaint_count: int | None = None
    post_period_label: str
    post_complaint_count: int | None = None
    absolute_change: int | None = None
    percentage_change: float | None = None
    daily_series: list[InterventionDailySeriesPoint] = Field(default_factory=list)
    disclaimer: str


class InterventionOut(CamelModel):
    id: str
    code: str
    title: str
    description: str
    department_id: str
    department_name: str
    hypothesis_id: str | None = None
    hypothesis_title: str | None = None
    recommendation_id: str | None = None
    origin_type: Literal["from_ai_recommendation", "officer_initiated"]
    location: str
    responsible_officer: str
    status: InterventionStatus
    start_date: str
    target_completion_date: str
    actual_completion_date: str | None = None
    related_complaint_ids: list[str] = Field(default_factory=list)
    approved_by: str | None = None
    approved_at: datetime | None = None
    progress_updates: list[InterventionProgressUpdateSchema] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class StatusDistributionItem(CamelModel):
    status: str
    label: str
    count: int


class DepartmentDistributionItem(CamelModel):
    department_id: str
    department_name: str
    total: int
    repeat_count: int
    reopened_count: int


class CategoryDistributionItem(CamelModel):
    category: str
    count: int


class LanguageDistributionItem(CamelModel):
    language: str
    label: str
    count: int


class AnalyticsOverviewDataOut(CamelModel):
    total_complaints: int
    open_complaints: int
    resolved_complaints: int
    reopened_complaints: int
    repeat_issue_count: int
    active_cluster_count: int
    pending_hypotheses_count: int
    active_interventions_count: int
    status_distribution: list[StatusDistributionItem]
    department_distribution: list[DepartmentDistributionItem]
    category_distribution: list[CategoryDistributionItem]
    language_distribution: list[LanguageDistributionItem]


class TrendPointOut(CamelModel):
    date: str
    total_complaints: int
    repeat_complaints: int
    resolved_complaints: int
    is_anomaly_spike: bool
    anomaly_note: str | None = None


class DepartmentPerformanceSummaryOut(CamelModel):
    department_id: str
    department_name: str
    total_complaints: int
    recurring_complaints: int
    resolved_count: int
    reopened_count: int
    avg_resolution_hours: float | None = None
    active_hypotheses_count: int
    completed_interventions_count: int
    in_progress_interventions_count: int


class AuditLogEntryOut(CamelModel):
    id: str
    timestamp: datetime
    actor_name: str
    actor_role: UserRole
    action: str
    entity_type: Literal[
        "complaint",
        "hypothesis",
        "recommendation",
        "intervention",
        "user",
        "department",
        "system",
    ]
    entity_id: str
    details: str


class NotificationItemOut(CamelModel):
    id: str
    title: str
    message: str
    severity: Literal["info", "warning", "alert"]
    created_at: datetime
    read: bool
    target_path: str
    department_id: str | None = None


class SystemSettingsStateOut(CamelModel):
    intelligence_mode: Literal["mock_demo", "fastapi_connected"]
    api_base_url_configured: bool
    semantic_model_name: str
    anomaly_engine_status: Literal["simulated", "online", "unavailable"]
    llm_explanation_engine_status: Literal["simulated", "online", "unavailable"]
    default_city_focus: str
    repeat_risk_threshold_note: str

