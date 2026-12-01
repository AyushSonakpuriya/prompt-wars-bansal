import argparse
import json
from datetime import datetime
from typing import Any

from geoalchemy2.elements import WKTElement
from sqlalchemy import delete, insert
from sqlalchemy.orm import Session

from app.core.config import BACKEND_DIR
from app.database.connection import SessionLocal
from app.models import (
    AuditLog,
    Cluster,
    Complaint,
    Department,
    GeographicHotspot,
    Intervention,
    InterventionMetric,
    Location,
    Notification,
    Recommendation,
    RootCauseHypothesis,
    User,
)
from app.services.intelligence import generate_embeddings_batch, mean_l2_normalized

SEED_FILE = BACKEND_DIR / "seed" / "seed_data.json"


def _dt(value: str | None) -> datetime | None:
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _point(lat: float, lng: float) -> WKTElement:
    return WKTElement(f"POINT({lng} {lat})", srid=4326)


def _upsert_batch(db: Session, model: type[Any], rows: list[Any], key_attr: str = "id") -> int:
    if not rows:
        return 0
    existing = {r[0] for r in db.query(getattr(model, key_attr)).all()}
    to_insert = [row for row in rows if getattr(row, key_attr) not in existing]
    to_update = [row for row in rows if getattr(row, key_attr) in existing]
    if to_insert:
        table_cols = list(model.__table__.columns)
        payloads = []
        for row in to_insert:
            item_dict: dict[str, Any] = {}
            for col in table_cols:
                val = getattr(row, col.key, None)
                if val is None and col.default is not None:
                    arg = col.default.arg
                    val = arg(None) if callable(arg) else arg
                item_dict[col.key] = val
            payloads.append(item_dict)
        # Multi-row INSERT batches all rows in a single round-trip over remote Postgres
        for i in range(0, len(payloads), 50):
            db.execute(insert(model).values(payloads[i : i + 50]))
    for row in to_update:
        db.merge(row)
    return len(rows)


def _clear_all_tables(db: Session) -> None:
    """Delete rows in reverse foreign-key order so re-seeding leaves zero leftover test records."""
    for model in (
        Notification,
        AuditLog,
        InterventionMetric,
        Intervention,
        Recommendation,
        RootCauseHypothesis,
        GeographicHotspot,
        Complaint,
        Cluster,
        Location,
        User,
        Department,
    ):
        db.execute(delete(model))
    db.flush()


def seed_db(session: Session | None = None, reset: bool = False) -> dict[str, Any]:
    if not SEED_FILE.exists():
        raise FileNotFoundError(f"Seed file not found: {SEED_FILE}")

    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    own_session = session is None
    db = session or SessionLocal()
    try:
        if reset:
            _clear_all_tables(db)

        _upsert_batch(
            db,
            Department,
            [
                Department(
                    id=item["id"],
                    code=item["code"],
                    name=item["name"],
                    description=item["description"],
                    categories=item["categories"],
                    head_officer_name=item["headOfficerName"],
                    is_active=item["isActive"],
                    assigned_user_count=item["assignedUserCount"],
                    created_at=_dt(item["createdAt"]),
                )
                for item in data["departments"]
            ],
        )
        db.flush()

        _upsert_batch(
            db,
            User,
            [
                User(
                    id=item["id"],
                    name=item["name"],
                    email=item["email"],
                    password_hash=item["passwordHash"],
                    role=item["role"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    designation=item["designation"],
                    is_active=item["isActive"],
                    last_login_at=_dt(item["lastLoginAt"]),
                    created_at=_dt(item["createdAt"]),
                )
                for item in data["users"]
            ],
        )

        loc_id_by_name: dict[str, str] = {
            item["locality"]: item["id"] for item in data["locations"]
        }
        _upsert_batch(
            db,
            Location,
            [
                Location(
                    id=item["id"],
                    locality=item["locality"],
                    ward=item["ward"],
                    zone=item["zone"],
                    latitude=item["latitude"],
                    longitude=item["longitude"],
                    geom=_point(item["latitude"], item["longitude"]),
                )
                for item in data["locations"]
            ],
        )
        db.flush()

        complaint_texts = [
            f"{item['title']} {item['description']} {item['category']} {item['locality']}"
            for item in data["complaints"]
        ]
        complaint_vecs, embed_engine = generate_embeddings_batch(complaint_texts, batch_size=50)
        vecs_by_complaint_id = {
            item["id"]: vec for item, vec in zip(data["complaints"], complaint_vecs)
        }

        _upsert_batch(
            db,
            Cluster,
            [
                Cluster(
                    id=item["id"],
                    code=item["code"],
                    title=item["title"],
                    summary=item["summary"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    category=item["category"],
                    complaint_ids=item["complaintIds"],
                    complaint_count=item["complaintCount"],
                    exact_duplicate_count=item["exactDuplicateCount"],
                    localities=item["localities"],
                    language_distribution=item["languageDistribution"],
                    first_reported_at=_dt(item["firstReportedAt"]),
                    last_reported_at=_dt(item["lastReportedAt"]),
                    cohesion_score=item["cohesionScore"],
                    trend_direction=item["trendDirection"],
                    related_hypothesis_id=item["relatedHypothesisId"],
                    hotspot_id=item["hotspotId"],
                    centroid_embedding=mean_l2_normalized(
                        [
                            vecs_by_complaint_id[cid]
                            for cid in item["complaintIds"]
                            if cid in vecs_by_complaint_id
                        ]
                    ),
                )
                for item in data["clusters"]
            ],
        )
        db.flush()

        _upsert_batch(
            db,
            Complaint,
            [
                Complaint(
                    id=item["id"],
                    reference_code=item["referenceCode"],
                    title=item["title"],
                    description=item["description"],
                    language=item["language"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    category=item["category"],
                    location_id=loc_id_by_name.get(item["locality"]),
                    locality=item["locality"],
                    ward=item["ward"],
                    latitude=item["latitude"],
                    longitude=item["longitude"],
                    geom=_point(item["latitude"], item["longitude"]),
                    submitted_at=_dt(item["submittedAt"]),
                    updated_at=_dt(item["updatedAt"]),
                    status=item["status"],
                    priority=item["priority"],
                    channel=item["channel"],
                    cluster_id=item["clusterId"],
                    is_repeat_indicator=item["isRepeatIndicator"],
                    is_exact_duplicate=item["isExactDuplicate"],
                    duplicate_of_complaint_id=item["duplicateOfComplaintId"],
                    similarity_score=item["similarityScore"],
                    repeat_risk_score=item["repeatRiskScore"],
                    repeat_risk_reason=item["repeatRiskReason"],
                    similar_resolved_complaint_ids=item["similarResolvedComplaintIds"],
                    resolution_history=item["resolutionHistory"],
                    timeline=item["timeline"],
                    embedding=vec,
                    synthetic_scenario_tag=item.get("syntheticScenarioTag"),
                )
                for item, vec in zip(data["complaints"], complaint_vecs)
            ],
        )

        _upsert_batch(
            db,
            GeographicHotspot,
            [
                GeographicHotspot(
                    id=item["id"],
                    locality=item["locality"],
                    ward=item["ward"],
                    location_id=loc_id_by_name.get(item["locality"]),
                    latitude=item["latitude"],
                    longitude=item["longitude"],
                    geom=_point(item["latitude"], item["longitude"]),
                    radius_meters=item["radiusMeters"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    complaint_count=item["complaintCount"],
                    repeat_count=item["repeatCount"],
                    top_categories=item["topCategories"],
                    cluster_ids=item["clusterIds"],
                    hypothesis_ids=item["hypothesisIds"],
                    severity=item["severity"],
                    is_simulated_coordinates=item["isSimulatedCoordinates"],
                    last_updated_at=_dt(item["lastUpdatedAt"]),
                )
                for item in data["geographicHotspots"]
            ],
        )

        _upsert_batch(
            db,
            RootCauseHypothesis,
            [
                RootCauseHypothesis(
                    id=item["id"],
                    code=item["code"],
                    title=item["title"],
                    hypothesis_statement=item["hypothesisStatement"],
                    probable_cause=item["probableCause"],
                    ai_explanation=item["aiExplanation"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    category=item["category"],
                    cluster_id=item["clusterId"],
                    cluster_code=item["clusterCode"],
                    affected_localities=item["affectedLocalities"],
                    supporting_complaint_ids=item["supportingComplaintIds"],
                    supporting_complaint_count=item["supportingComplaintCount"],
                    confidence_score=item["confidenceScore"],
                    evidence_strength=item["evidenceStrength"],
                    review_status=item["reviewStatus"],
                    is_ai_generated=item["isAiGenerated"],
                    verified_finding_note=item["verifiedFindingNote"],
                    generated_at=_dt(item["generatedAt"]),
                    reviewed_at=_dt(item["reviewedAt"]),
                    reviewed_by=item["reviewedBy"],
                    review_notes=item["reviewNotes"],
                    recommendation_ids=item["recommendationIds"],
                )
                for item in data["rootCauseHypotheses"]
            ],
        )
        db.flush()

        _upsert_batch(
            db,
            Recommendation,
            [
                Recommendation(
                    id=item["id"],
                    code=item["code"],
                    title=item["title"],
                    suggested_action=item["suggestedAction"],
                    rationale=item["rationale"],
                    expected_outcome=item["expectedOutcome"],
                    hypothesis_id=item["hypothesisId"],
                    hypothesis_title=item["hypothesisTitle"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    affected_locality=item["affectedLocality"],
                    supporting_complaint_count=item["supportingComplaintCount"],
                    status=item["status"],
                    is_ai_generated=item["isAiGenerated"],
                    created_at=_dt(item["createdAt"]),
                    reviewed_at=_dt(item["reviewedAt"]),
                    reviewed_by=item["reviewedBy"],
                    review_note=item["reviewNote"],
                    linked_intervention_id=item["linkedInterventionId"],
                )
                for item in data["recommendations"]
            ],
        )
        db.flush()

        _upsert_batch(
            db,
            Intervention,
            [
                Intervention(
                    id=item["id"],
                    code=item["code"],
                    title=item["title"],
                    description=item["description"],
                    department_id=item["departmentId"],
                    department_name=item["departmentName"],
                    hypothesis_id=item["hypothesisId"],
                    hypothesis_title=item["hypothesisTitle"],
                    recommendation_id=item["recommendationId"],
                    origin_type=item["originType"],
                    location=item["location"],
                    responsible_officer=item["responsibleOfficer"],
                    status=item["status"],
                    start_date=item["startDate"],
                    target_completion_date=item["targetCompletionDate"],
                    actual_completion_date=item["actualCompletionDate"],
                    related_complaint_ids=item["relatedComplaintIds"],
                    approved_by=item["approvedBy"],
                    approved_at=_dt(item["approvedAt"]),
                    progress_updates=item["progressUpdates"],
                    created_at=_dt(item["createdAt"]),
                    updated_at=_dt(item["updatedAt"]),
                )
                for item in data["interventions"]
            ],
        )
        db.flush()

        _upsert_batch(
            db,
            InterventionMetric,
            [
                InterventionMetric(
                    id=item["id"],
                    intervention_id=item["interventionId"],
                    has_sufficient_data=item["hasSufficientData"],
                    insufficient_data_reason=item["insufficientDataReason"],
                    baseline_period_label=item["baselinePeriodLabel"],
                    baseline_complaint_count=item["baselineComplaintCount"],
                    post_period_label=item["postPeriodLabel"],
                    post_complaint_count=item["postComplaintCount"],
                    absolute_change=item["absoluteChange"],
                    percentage_change=item["percentageChange"],
                    daily_series=item["dailySeries"],
                    disclaimer=item["disclaimer"],
                )
                for item in data["interventionMetrics"]
            ],
        )

        _upsert_batch(
            db,
            AuditLog,
            [
                AuditLog(
                    id=item["id"],
                    timestamp=_dt(item["timestamp"]),
                    actor_name=item["actorName"],
                    actor_role=item["actorRole"],
                    action=item["action"],
                    entity_type=item["entityType"],
                    entity_id=item["entityId"],
                    details=item["details"],
                )
                for item in data["auditLogs"]
            ],
        )

        _upsert_batch(
            db,
            Notification,
            [
                Notification(
                    id=item["id"],
                    title=item["title"],
                    message=item["message"],
                    severity=item["severity"],
                    created_at=_dt(item["createdAt"]),
                    read=item["read"],
                    target_path=item["targetPath"],
                    department_id=item["departmentId"],
                )
                for item in data["notifications"]
            ],
        )

        db.commit()
        return {
            "embeddingEngine": embed_engine,
            "departments": len(data["departments"]),
            "users": len(data["users"]),
            "locations": len(data["locations"]),
            "clusters": len(data["clusters"]),
            "complaints": len(data["complaints"]),
            "geographicHotspots": len(data["geographicHotspots"]),
            "rootCauseHypotheses": len(data["rootCauseHypotheses"]),
            "recommendations": len(data["recommendations"]),
            "interventions": len(data["interventions"]),
            "interventionMetrics": len(data["interventionMetrics"]),
            "auditLogs": len(data["auditLogs"]),
            "notifications": len(data["notifications"]),
        }
    finally:
        if own_session:
            db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed Indore grievance data into PostgreSQL.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Clear all application tables before seeding so temporary test records are removed.",
    )
    args = parser.parse_args()
    counts = seed_db(reset=args.reset)
    print(f"Database seeded successfully: {counts}")
