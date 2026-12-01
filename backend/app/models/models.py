from datetime import datetime, timezone

from geoalchemy2 import Geography
from pgvector.sqlalchemy import Vector
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB

from app.database.connection import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Department(Base):
    __tablename__ = "departments"

    id = Column(String(64), primary_key=True)
    code = Column(String(16), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    categories = Column(JSONB, nullable=False, default=list)
    head_officer_name = Column(String(160), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    assigned_user_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    name = Column(String(160), nullable=False)
    email = Column(String(200), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, index=True)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    department_name = Column(String(200), nullable=True)
    designation = Column(String(200), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    last_login_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class Location(Base):
    __tablename__ = "locations"

    id = Column(String(64), primary_key=True)
    locality = Column(String(160), unique=True, nullable=False, index=True)
    ward = Column(String(64), nullable=False)
    zone = Column(String(64), nullable=False, default="Zone 1")
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    geom = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class Cluster(Base):
    __tablename__ = "clusters"

    id = Column(String(64), primary_key=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(300), nullable=False)
    summary = Column(Text, nullable=False)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    department_name = Column(String(200), nullable=False)
    category = Column(String(160), nullable=False)
    complaint_ids = Column(JSONB, nullable=False, default=list)
    complaint_count = Column(Integer, nullable=False, default=0)
    exact_duplicate_count = Column(Integer, nullable=False, default=0)
    localities = Column(JSONB, nullable=False, default=list)
    language_distribution = Column(
        JSONB, nullable=False, default=lambda: {"hi": 0, "en": 0, "hinglish": 0}
    )
    first_reported_at = Column(DateTime(timezone=True), nullable=False)
    last_reported_at = Column(DateTime(timezone=True), nullable=False)
    cohesion_score = Column(Float, nullable=True)
    trend_direction = Column(String(32), nullable=False, default="stable")
    related_hypothesis_id = Column(String(64), nullable=True)
    hotspot_id = Column(String(64), nullable=True)
    centroid_embedding = Column(Vector(768), nullable=True)


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(String(64), primary_key=True)
    reference_code = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(400), nullable=False)
    description = Column(Text, nullable=False)
    language = Column(String(16), nullable=False, index=True)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    department_name = Column(String(200), nullable=False)
    category = Column(String(160), nullable=False, index=True)
    location_id = Column(
        String(64), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True, index=True
    )
    locality = Column(String(160), nullable=False, index=True)
    ward = Column(String(64), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    geom = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    submitted_at = Column(DateTime(timezone=True), nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    status = Column(String(32), nullable=False, default="open", index=True)
    priority = Column(String(16), nullable=False, default="medium")
    channel = Column(String(64), nullable=False, default="Helpline 181")
    cluster_id = Column(
        String(64), ForeignKey("clusters.id", ondelete="SET NULL"), nullable=True, index=True
    )
    is_repeat_indicator = Column(Boolean, nullable=False, default=False)
    is_exact_duplicate = Column(Boolean, nullable=False, default=False)
    duplicate_of_complaint_id = Column(String(64), nullable=True)
    similarity_score = Column(Float, nullable=True)
    repeat_risk_score = Column(Float, nullable=True)
    repeat_risk_reason = Column(Text, nullable=True)
    similar_resolved_complaint_ids = Column(JSONB, nullable=False, default=list)
    resolution_history = Column(JSONB, nullable=False, default=list)
    timeline = Column(JSONB, nullable=False, default=list)
    embedding = Column(Vector(768), nullable=True)
    # Hidden internal tag for offline evaluation / synthetic scenario tracking; never exposed in API responses
    synthetic_scenario_tag = Column(String(120), nullable=True)


class GeographicHotspot(Base):
    __tablename__ = "geographic_hotspots"

    id = Column(String(64), primary_key=True)
    locality = Column(String(160), nullable=False, index=True)
    ward = Column(String(64), nullable=False)
    location_id = Column(
        String(64), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True
    )
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    geom = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)
    radius_meters = Column(Integer, nullable=False, default=750)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    department_name = Column(String(200), nullable=False)
    complaint_count = Column(Integer, nullable=False, default=0)
    repeat_count = Column(Integer, nullable=False, default=0)
    top_categories = Column(JSONB, nullable=False, default=list)
    cluster_ids = Column(JSONB, nullable=False, default=list)
    hypothesis_ids = Column(JSONB, nullable=False, default=list)
    severity = Column(String(16), nullable=False, default="medium")
    is_simulated_coordinates = Column(Boolean, nullable=False, default=True)
    last_updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class RootCauseHypothesis(Base):
    __tablename__ = "root_cause_hypotheses"

    id = Column(String(64), primary_key=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(300), nullable=False)
    hypothesis_statement = Column(Text, nullable=False)
    probable_cause = Column(Text, nullable=False)
    ai_explanation = Column(Text, nullable=False)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    department_name = Column(String(200), nullable=False)
    category = Column(String(160), nullable=False)
    cluster_id = Column(
        String(64), ForeignKey("clusters.id", ondelete="CASCADE"), nullable=False, index=True
    )
    cluster_code = Column(String(64), nullable=False)
    affected_localities = Column(JSONB, nullable=False, default=list)
    supporting_complaint_ids = Column(JSONB, nullable=False, default=list)
    supporting_complaint_count = Column(Integer, nullable=False, default=0)
    confidence_score = Column(Float, nullable=True)
    evidence_strength = Column(String(32), nullable=False, default="moderate")
    review_status = Column(String(32), nullable=False, default="pending_review", index=True)
    is_ai_generated = Column(Boolean, nullable=False, default=True)
    verified_finding_note = Column(Text, nullable=True)
    generated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    reviewed_by = Column(String(160), nullable=True)
    review_notes = Column(JSONB, nullable=False, default=list)
    recommendation_ids = Column(JSONB, nullable=False, default=list)


class Recommendation(Base):
    __tablename__ = "recommendations"

    id = Column(String(64), primary_key=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(350), nullable=False)
    suggested_action = Column(Text, nullable=False)
    rationale = Column(Text, nullable=False)
    expected_outcome = Column(Text, nullable=True)
    hypothesis_id = Column(
        String(64), ForeignKey("root_cause_hypotheses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    hypothesis_title = Column(String(300), nullable=False)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    department_name = Column(String(200), nullable=False)
    affected_locality = Column(String(200), nullable=False)
    supporting_complaint_count = Column(Integer, nullable=False, default=0)
    status = Column(String(32), nullable=False, default="pending_review", index=True)
    is_ai_generated = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    reviewed_by = Column(String(160), nullable=True)
    review_note = Column(Text, nullable=True)
    linked_intervention_id = Column(String(64), nullable=True)


class Intervention(Base):
    __tablename__ = "interventions"

    id = Column(String(64), primary_key=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    title = Column(String(350), nullable=False)
    description = Column(Text, nullable=False)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    department_name = Column(String(200), nullable=False)
    hypothesis_id = Column(
        String(64), ForeignKey("root_cause_hypotheses.id", ondelete="SET NULL"), nullable=True
    )
    hypothesis_title = Column(String(300), nullable=True)
    recommendation_id = Column(
        String(64), ForeignKey("recommendations.id", ondelete="SET NULL"), nullable=True
    )
    origin_type = Column(String(48), nullable=False, default="officer_initiated")
    location = Column(String(250), nullable=False)
    responsible_officer = Column(String(160), nullable=False)
    status = Column(String(32), nullable=False, default="proposed", index=True)
    start_date = Column(String(32), nullable=False)
    target_completion_date = Column(String(32), nullable=False)
    actual_completion_date = Column(String(32), nullable=True)
    related_complaint_ids = Column(JSONB, nullable=False, default=list)
    approved_by = Column(String(160), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    progress_updates = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class InterventionMetric(Base):
    __tablename__ = "intervention_metrics"

    id = Column(String(64), primary_key=True)
    intervention_id = Column(
        String(64), ForeignKey("interventions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    has_sufficient_data = Column(Boolean, nullable=False, default=False)
    insufficient_data_reason = Column(Text, nullable=True)
    baseline_period_label = Column(String(160), nullable=False)
    baseline_complaint_count = Column(Integer, nullable=True)
    post_period_label = Column(String(160), nullable=False)
    post_complaint_count = Column(Integer, nullable=True)
    absolute_change = Column(Integer, nullable=True)
    percentage_change = Column(Float, nullable=True)
    daily_series = Column(JSONB, nullable=False, default=list)
    disclaimer = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utc_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(64), primary_key=True)
    timestamp = Column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    actor_name = Column(String(160), nullable=False)
    actor_role = Column(String(32), nullable=False)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(48), nullable=False, index=True)
    entity_id = Column(String(64), nullable=False)
    details = Column(Text, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(64), primary_key=True)
    title = Column(String(250), nullable=False)
    message = Column(Text, nullable=False)
    severity = Column(String(16), nullable=False, default="info")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)
    read = Column(Boolean, nullable=False, default=False)
    target_path = Column(String(250), nullable=False)
    department_id = Column(
        String(64), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True
    )
