from pydantic import EmailStr, Field

from app.schemas.base import CamelModel
from app.schemas.domain import (
    ComplaintChannel,
    ComplaintClusterOut,
    ComplaintOut,
    ComplaintPriority,
    HypothesisReviewStatus,
    InterventionStatus,
    LanguageCode,
    RecommendationStatus,
    SimilarComplaintMatchOut,
    UserOut,
    UserRole,
)


class LoginCredentialsIn(CamelModel):
    identifier: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=1, max_length=200)


class AuthSessionOut(CamelModel):
    user: UserOut
    token: str
    is_mock_session: bool = False


class CreateComplaintIn(CamelModel):
    title: str = Field(min_length=3, max_length=400)
    description: str = Field(min_length=5, max_length=5000)
    language: LanguageCode
    department_id: str = Field(min_length=1, max_length=64)
    category: str = Field(min_length=1, max_length=160)
    locality: str = Field(min_length=1, max_length=160)
    ward: str = Field(min_length=1, max_length=64)
    priority: ComplaintPriority
    channel: ComplaintChannel


class SimilarComplaintsRequestIn(CamelModel):
    complaint_id: str | None = None
    text: str | None = None
    department_id: str | None = None
    limit: int = Field(default=10, ge=1, le=50)


class SimilarComplaintsResponseOut(CamelModel):
    query_id: str | None = None
    matches: list[SimilarComplaintMatchOut]
    analysis_pending: bool
    note: str | None = None


class ClusterDetailResponseOut(CamelModel):
    cluster: ComplaintClusterOut
    complaints: list[ComplaintOut]


class HypothesisReviewIn(CamelModel):
    status: HypothesisReviewStatus
    note: str = Field(default="", max_length=2000)
    modified_statement: str | None = Field(default=None, max_length=4000)
    modified_probable_cause: str | None = Field(default=None, max_length=4000)


class RecommendationActionIn(CamelModel):
    status: RecommendationStatus
    review_note: str | None = Field(default=None, max_length=2000)


class CreateInterventionIn(CamelModel):
    title: str = Field(min_length=3, max_length=350)
    description: str = Field(min_length=5, max_length=4000)
    department_id: str = Field(min_length=1, max_length=64)
    hypothesis_id: str | None = None
    recommendation_id: str | None = None
    location: str = Field(min_length=1, max_length=250)
    responsible_officer: str = Field(min_length=1, max_length=160)
    start_date: str = Field(min_length=8, max_length=32)
    target_completion_date: str = Field(min_length=8, max_length=32)
    related_complaint_ids: list[str] = Field(default_factory=list)


class UpdateInterventionStatusIn(CamelModel):
    status: InterventionStatus
    note: str = Field(min_length=1, max_length=2000)
    actual_completion_date: str | None = None


class CreateUserIn(CamelModel):
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    role: UserRole
    department_id: str | None = None
    designation: str = Field(min_length=2, max_length=200)


class UpdateUserIn(CamelModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    role: UserRole | None = None
    department_id: str | None = None
    designation: str | None = Field(default=None, min_length=2, max_length=200)
    is_active: bool | None = None


class CreateDepartmentIn(CamelModel):
    code: str = Field(min_length=2, max_length=16)
    name: str = Field(min_length=2, max_length=200)
    description: str = Field(min_length=2, max_length=2000)
    categories: list[str] = Field(min_length=1)
    head_officer_name: str = Field(min_length=2, max_length=160)


class UpdateDepartmentIn(CamelModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, min_length=2, max_length=2000)
    categories: list[str] | None = None
    head_officer_name: str | None = Field(default=None, min_length=2, max_length=160)
    is_active: bool | None = None


class GenerateInsightsRequestIn(CamelModel):
    cluster_id: str | None = Field(default=None, max_length=64)
    department_id: str | None = Field(default=None, max_length=64)


class GenerateRecommendationsRequestIn(CamelModel):
    hypothesis_id: str | None = Field(default=None, max_length=64)
    department_id: str | None = Field(default=None, max_length=64)

