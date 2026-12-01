import math
from collections import defaultdict
from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, defer, load_only

from app.core.security import PERMISSIONS, get_effective_department_scope, require_permission
from app.database.connection import get_db
from app.models import (
    Cluster,
    Complaint,
    Department,
    GeographicHotspot,
    Intervention,
    RootCauseHypothesis,
    User,
)
from app.schemas import (
    AnalyticsOverviewDataOut,
    DepartmentPerformanceSummaryOut,
    GeographicHotspotOut,
    TrendPointOut,
)

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _apply_complaint_filters(
    q, department_id: str | None, date_from: str | None, date_to: str | None
):
    if department_id:
        q = q.filter(Complaint.department_id == department_id)
    if date_from:
        dt_from = datetime.fromisoformat(f"{date_from}T00:00:00+00:00")
        q = q.filter(Complaint.submitted_at >= dt_from)
    if date_to:
        dt_to = datetime.fromisoformat(f"{date_to}T23:59:59+00:00")
        q = q.filter(Complaint.submitted_at <= dt_to)
    return q


@router.get("/overview", response_model=AnalyticsOverviewDataOut)
def get_analytics_overview(
    departmentId: str | None = None,
    dateFrom: str | None = None,
    dateTo: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_ANALYTICS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)

    cmps = _apply_complaint_filters(
        db.query(Complaint).options(
            load_only(
                Complaint.id,
                Complaint.department_id,
                Complaint.category,
                Complaint.language,
                Complaint.status,
                Complaint.is_repeat_indicator,
            )
        ),
        dept_scope,
        dateFrom,
        dateTo,
    ).all()

    clu_q = db.query(Cluster).options(load_only(Cluster.id))
    hyp_q = db.query(RootCauseHypothesis).options(
        load_only(RootCauseHypothesis.id, RootCauseHypothesis.review_status)
    )
    int_q = db.query(Intervention).options(
        load_only(Intervention.id, Intervention.status)
    )
    dept_q = db.query(Department).options(load_only(Department.id, Department.name))
    if dept_scope:
        clu_q = clu_q.filter(Cluster.department_id == dept_scope)
        hyp_q = hyp_q.filter(RootCauseHypothesis.department_id == dept_scope)
        int_q = int_q.filter(Intervention.department_id == dept_scope)
        dept_q = dept_q.filter(Department.id == dept_scope)

    clusters = clu_q.all()
    hypotheses = hyp_q.all()
    interventions = int_q.all()
    departments = dept_q.all()

    status_counts = {"open": 0, "in_progress": 0, "resolved": 0, "reopened": 0, "escalated": 0}
    cat_counts: dict[str, int] = defaultdict(int)
    lang_counts = {"hi": 0, "en": 0, "hinglish": 0}

    for c in cmps:
        status_counts[c.status] = status_counts.get(c.status, 0) + 1
        cat_counts[c.category] += 1
        if c.language in lang_counts:
            lang_counts[c.language] += 1

    dept_dist = []
    for d in departments:
        d_cmps = [c for c in cmps if c.department_id == d.id]
        dept_dist.append(
            {
                "departmentId": d.id,
                "departmentName": d.name,
                "total": len(d_cmps),
                "repeatCount": sum(1 for c in d_cmps if c.is_repeat_indicator),
                "reopenedCount": sum(1 for c in d_cmps if c.status == "reopened"),
            }
        )

    return AnalyticsOverviewDataOut(
        total_complaints=len(cmps),
        open_complaints=status_counts["open"] + status_counts["in_progress"] + status_counts["escalated"],
        resolved_complaints=status_counts["resolved"],
        reopened_complaints=status_counts["reopened"],
        repeat_issue_count=sum(1 for c in cmps if c.is_repeat_indicator),
        active_cluster_count=len(clusters),
        pending_hypotheses_count=sum(1 for h in hypotheses if h.review_status == "pending_review"),
        active_interventions_count=sum(
            1
            for iv in interventions
            if iv.status in {"proposed", "under_review", "approved", "in_progress"}
        ),
        status_distribution=[
            {"status": "open", "label": "Open", "count": status_counts["open"]},
            {"status": "in_progress", "label": "In Progress", "count": status_counts["in_progress"]},
            {"status": "resolved", "label": "Resolved", "count": status_counts["resolved"]},
            {"status": "reopened", "label": "Reopened", "count": status_counts["reopened"]},
            {"status": "escalated", "label": "Escalated", "count": status_counts["escalated"]},
        ],
        department_distribution=dept_dist,
        category_distribution=[
            {"category": cat, "count": cnt}
            for cat, cnt in sorted(cat_counts.items(), key=lambda item: item[1], reverse=True)
        ],
        language_distribution=[
            {"language": "hi", "label": "Hindi (हिन्दी)", "count": lang_counts["hi"]},
            {"language": "en", "label": "English", "count": lang_counts["en"]},
            {"language": "hinglish", "label": "Hinglish", "count": lang_counts["hinglish"]},
        ],
    )


@router.get("/trends", response_model=list[TrendPointOut])
def get_analytics_trends(
    departmentId: str | None = None,
    dateFrom: str | None = None,
    dateTo: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_TREND_ANALYSIS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    cmps = _apply_complaint_filters(
        db.query(Complaint).options(
            load_only(
                Complaint.id,
                Complaint.submitted_at,
                Complaint.is_repeat_indicator,
                Complaint.status,
            )
        ),
        dept_scope,
        dateFrom,
        dateTo,
    ).all()

    buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "repeat": 0, "resolved": 0}
    )
    for c in cmps:
        day = c.submitted_at.date().isoformat()
        buckets[day]["total"] += 1
        if c.is_repeat_indicator or c.status == "reopened":
            buckets[day]["repeat"] += 1
        if c.status == "resolved":
            buckets[day]["resolved"] += 1

    if not buckets:
        return []

    sorted_days = sorted(buckets.keys())
    totals = [buckets[d]["total"] for d in sorted_days]
    mean = sum(totals) / len(totals)
    variance = sum((x - mean) ** 2 for x in totals) / len(totals)
    std_dev = math.sqrt(variance)

    points: list[TrendPointOut] = []
    for day in sorted_days:
        total = buckets[day]["total"]
        repeat = buckets[day]["repeat"]
        resolved = buckets[day]["resolved"]
        z_score = (total - mean) / std_dev if std_dev > 0 else 0.0
        repeat_ratio = (repeat / total) if total > 0 else 0.0
        is_spike = (total >= 4 and z_score >= 1.25) or (total >= 4 and repeat_ratio >= 0.65)
        note = None
        if is_spike:
            note = (
                f"Statistical spike detected (z={z_score:.2f}, {total} complaints, "
                f"{repeat} repeat-flagged / {round(repeat_ratio * 100)}% repeat ratio)."
            )
        points.append(
            TrendPointOut(
                date=day,
                total_complaints=total,
                repeat_complaints=repeat,
                resolved_complaints=resolved,
                is_anomaly_spike=is_spike,
                anomaly_note=note,
            )
        )
    return points


@router.get("/hotspots", response_model=list[GeographicHotspotOut])
def get_analytics_hotspots(
    departmentId: str | None = None,
    category: str | None = None,
    locality: str | None = None,
    clusterId: str | None = None,
    dateFrom: str | None = None,
    dateTo: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_GEOGRAPHIC"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(GeographicHotspot).options(defer(GeographicHotspot.geom))
    if dept_scope:
        q = q.filter(GeographicHotspot.department_id == dept_scope)
    if locality:
        q = q.filter(GeographicHotspot.locality == locality)
    if dateFrom:
        dt_from = datetime.fromisoformat(f"{dateFrom}T00:00:00+00:00")
        q = q.filter(GeographicHotspot.last_updated_at >= dt_from)
    if dateTo:
        dt_to = datetime.fromisoformat(f"{dateTo}T23:59:59+00:00")
        q = q.filter(GeographicHotspot.last_updated_at <= dt_to)

    hotspots = q.order_by(GeographicHotspot.complaint_count.desc()).all()
    if category:
        hotspots = [h for h in hotspots if category in (h.top_categories or [])]
    if clusterId:
        hotspots = [h for h in hotspots if clusterId in (h.cluster_ids or [])]

    return [GeographicHotspotOut.model_validate(h) for h in hotspots]


@router.get("/departments", response_model=list[DepartmentPerformanceSummaryOut])
def get_department_performance(
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_DEPARTMENT_PERFORMANCE"])),
    db: Session = Depends(get_db),
):
    departments = db.query(Department).options(load_only(Department.id, Department.name)).all()
    complaints = (
        db.query(Complaint)
        .options(
            load_only(
                Complaint.id,
                Complaint.department_id,
                Complaint.is_repeat_indicator,
                Complaint.status,
                Complaint.submitted_at,
                Complaint.resolution_history,
            )
        )
        .all()
    )
    hypotheses = (
        db.query(RootCauseHypothesis)
        .options(
            load_only(
                RootCauseHypothesis.id,
                RootCauseHypothesis.department_id,
                RootCauseHypothesis.review_status,
            )
        )
        .all()
    )
    interventions = (
        db.query(Intervention)
        .options(
            load_only(
                Intervention.id,
                Intervention.department_id,
                Intervention.status,
            )
        )
        .all()
    )

    summaries: list[DepartmentPerformanceSummaryOut] = []
    for d in departments:
        d_cmps = [c for c in complaints if c.department_id == d.id]
        d_hyps = [h for h in hypotheses if h.department_id == d.id]
        d_ints = [i for i in interventions if i.department_id == d.id]

        durations_hours: list[float] = []
        for cmp in d_cmps:
            if cmp.resolution_history:
                first_res = cmp.resolution_history[0].get("resolvedAt")
                if first_res:
                    try:
                        res_dt = datetime.fromisoformat(str(first_res).replace("Z", "+00:00"))
                        delta_h = (res_dt - cmp.submitted_at).total_seconds() / 3600.0
                        if delta_h >= 0:
                            durations_hours.append(delta_h)
                    except ValueError:
                        pass

        avg_hours = (
            round(sum(durations_hours) / len(durations_hours), 1) if durations_hours else None
        )

        summaries.append(
            DepartmentPerformanceSummaryOut(
                department_id=d.id,
                department_name=d.name,
                total_complaints=len(d_cmps),
                recurring_complaints=sum(1 for c in d_cmps if c.is_repeat_indicator),
                resolved_count=sum(1 for c in d_cmps if c.status == "resolved"),
                reopened_count=sum(1 for c in d_cmps if c.status == "reopened"),
                avg_resolution_hours=avg_hours,
                active_hypotheses_count=sum(
                    1 for h in d_hyps if h.review_status != "rejected"
                ),
                completed_interventions_count=sum(
                    1 for i in d_ints if i.status == "completed"
                ),
                in_progress_interventions_count=sum(
                    1
                    for i in d_ints
                    if i.status in {"approved", "in_progress", "under_review", "proposed"}
                ),
            )
        )
    return summaries

