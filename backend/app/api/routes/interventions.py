import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    PERMISSIONS,
    enforce_department_access,
    get_effective_department_scope,
    require_permission,
)
from app.database.connection import get_db
from app.models import (
    Complaint,
    Department,
    Intervention,
    InterventionMetric,
    Recommendation,
    RootCauseHypothesis,
    User,
)
from app.schemas import (
    CreateInterventionIn,
    InterventionMetricsOut,
    InterventionOut,
    UpdateInterventionStatusIn,
)
from app.services.intelligence import INDORE_LOCALITY_COORDS, record_audit_log

router = APIRouter(prefix="/interventions", tags=["interventions"])

STANDARD_DISCLAIMER = (
    "Observed association only: a decrease in complaint volume following an intervention "
    "does not by itself prove causation without controlled field verification."
)


def _parse_date(date_str: str) -> datetime:
    return datetime.fromisoformat(f"{date_str[:10]}T00:00:00+00:00")


def _compute_intervention_metrics(
    db: Session, iv: Intervention, stored: InterventionMetric | None
) -> InterventionMetricsOut:
    if iv.status != "completed" or not iv.actual_completion_date:
        if stored:
            return InterventionMetricsOut.model_validate(stored)
        return InterventionMetricsOut(
            intervention_id=iv.id,
            has_sufficient_data=False,
            insufficient_data_reason=(
                "Intervention is not yet completed; post-implementation observation cannot begin."
            ),
            baseline_period_label=f"Pre-{iv.start_date}",
            baseline_complaint_count=len(iv.related_complaint_ids or []) or None,
            post_period_label="Pending completion",
            post_complaint_count=None,
            absolute_change=None,
            percentage_change=None,
            daily_series=[],
            disclaimer=STANDARD_DISCLAIMER,
        )

    if stored and stored.has_sufficient_data:
        return InterventionMetricsOut.model_validate(stored)

    start_dt = _parse_date(iv.start_date)
    end_dt = _parse_date(iv.actual_completion_date)
    now = datetime.now(timezone.utc)
    days_elapsed = (now - end_dt).days

    matched_locs = [loc for loc in INDORE_LOCALITY_COORDS if loc.lower() in iv.location.lower()]
    q_base = db.query(Complaint).filter(Complaint.department_id == iv.department_id)
    if matched_locs:
        q_base = q_base.filter(Complaint.locality.in_(matched_locs))

    pre_start = start_dt - timedelta(days=21)
    baseline_count = q_base.filter(
        Complaint.submitted_at >= pre_start,
        Complaint.submitted_at < start_dt,
    ).count()

    if days_elapsed < 7:
        return InterventionMetricsOut(
            intervention_id=iv.id,
            has_sufficient_data=False,
            insufficient_data_reason=(
                f"Intervention completed on {iv.actual_completion_date}; at least 7 days of "
                "post-completion observation data are required before computing before-and-after metrics."
            ),
            baseline_period_label=f"{pre_start.date().isoformat()} – {iv.start_date}",
            baseline_complaint_count=baseline_count,
            post_period_label=f"Post-completion window pending ({max(0, days_elapsed)}d elapsed)",
            post_complaint_count=None,
            absolute_change=None,
            percentage_change=None,
            daily_series=[],
            disclaimer=STANDARD_DISCLAIMER,
        )

    post_end = end_dt + timedelta(days=21)
    post_count = q_base.filter(
        Complaint.submitted_at > end_dt,
        Complaint.submitted_at <= post_end,
    ).count()

    abs_change = post_count - baseline_count
    pct_change = (
        round((abs_change / baseline_count) * 100, 1) if baseline_count > 0 else None
    )

    series = []
    for w in range(3, 0, -1):
        w_start = start_dt - timedelta(days=w * 7)
        w_end = w_start + timedelta(days=7)
        cnt = q_base.filter(
            Complaint.submitted_at >= w_start, Complaint.submitted_at < w_end
        ).count()
        series.append({"periodLabel": f"Week -{w}", "phase": "before", "complaintCount": cnt})
    for w in range(1, 4):
        w_start = end_dt + timedelta(days=(w - 1) * 7)
        w_end = w_start + timedelta(days=7)
        if w_start > now:
            break
        cnt = q_base.filter(
            Complaint.submitted_at > w_start, Complaint.submitted_at <= w_end
        ).count()
        series.append({"periodLabel": f"Week +{w}", "phase": "after", "complaintCount": cnt})

    return InterventionMetricsOut(
        intervention_id=iv.id,
        has_sufficient_data=True,
        insufficient_data_reason=None,
        baseline_period_label=f"{pre_start.date().isoformat()} – {iv.start_date}",
        baseline_complaint_count=baseline_count,
        post_period_label=f"{iv.actual_completion_date} – {min(now, post_end).date().isoformat()}",
        post_complaint_count=post_count,
        absolute_change=abs_change,
        percentage_change=pct_change,
        daily_series=series,
        disclaimer=STANDARD_DISCLAIMER,
    )


@router.get("", response_model=list[InterventionOut])
def list_interventions(
    departmentId: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_INTERVENTIONS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(Intervention)
    if dept_scope:
        q = q.filter(Intervention.department_id == dept_scope)
    items = q.order_by(Intervention.updated_at.desc()).all()
    return [InterventionOut.model_validate(iv) for iv in items]


@router.get("/{intervention_id}", response_model=InterventionOut)
def get_intervention(
    intervention_id: str,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_INTERVENTIONS"])),
    db: Session = Depends(get_db),
):
    iv = db.query(Intervention).filter(Intervention.id == intervention_id).first()
    if not iv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Intervention {intervention_id} not found.",
        )
    enforce_department_access(current_user, iv.department_id)
    return InterventionOut.model_validate(iv)


@router.post("", response_model=InterventionOut, status_code=status.HTTP_201_CREATED)
def create_intervention(
    payload: CreateInterventionIn,
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_INTERVENTION"])),
    db: Session = Depends(get_db),
):
    target_dept_id = get_effective_department_scope(current_user, payload.department_id)
    if not target_dept_id:
        target_dept_id = payload.department_id
    enforce_department_access(current_user, target_dept_id)

    dept = db.query(Department).filter(Department.id == target_dept_id).first()
    if not dept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department {target_dept_id} not found.",
        )

    hyp = (
        db.query(RootCauseHypothesis)
        .filter(RootCauseHypothesis.id == payload.hypothesis_id)
        .first()
        if payload.hypothesis_id
        else None
    )

    num = db.query(Intervention).count() + 1
    new_id = f"INT-IND-{num:03d}"
    while db.query(Intervention).filter(Intervention.id == new_id).first():
        num += 1
        new_id = f"INT-IND-{num:03d}"
    code = f"PRV-{dept.code}-{num:02d}"
    now = datetime.now(timezone.utc)

    iv = Intervention(
        id=new_id,
        code=code,
        title=payload.title.strip(),
        description=payload.description.strip(),
        department_id=dept.id,
        department_name=dept.name,
        hypothesis_id=hyp.id if hyp else payload.hypothesis_id,
        hypothesis_title=hyp.title if hyp else None,
        recommendation_id=payload.recommendation_id,
        origin_type="from_ai_recommendation" if payload.recommendation_id else "officer_initiated",
        location=payload.location.strip(),
        responsible_officer=payload.responsible_officer.strip(),
        status="proposed",
        start_date=payload.start_date,
        target_completion_date=payload.target_completion_date,
        actual_completion_date=None,
        related_complaint_ids=payload.related_complaint_ids,
        approved_by=None,
        approved_at=None,
        progress_updates=[
            {
                "id": f"IPU-{num}-1",
                "timestamp": now.isoformat(),
                "authorName": current_user.name,
                "statusAfter": "proposed",
                "note": (
                    f"Created from AI Recommendation {payload.recommendation_id}."
                    if payload.recommendation_id
                    else "Created directly by department officer."
                ),
            }
        ],
        created_at=now,
        updated_at=now,
    )
    db.add(iv)

    metric = InterventionMetric(
        id=f"IMET-{num:03d}",
        intervention_id=new_id,
        has_sufficient_data=False,
        insufficient_data_reason=(
            "Intervention newly created; before-and-after comparison requires completion and post-implementation observation."
        ),
        baseline_period_label=f"Prior to {payload.start_date}",
        baseline_complaint_count=len(payload.related_complaint_ids) or None,
        post_period_label="Pending execution",
        post_complaint_count=None,
        absolute_change=None,
        percentage_change=None,
        daily_series=[],
        disclaimer=STANDARD_DISCLAIMER,
    )
    db.add(metric)

    if payload.recommendation_id:
        rec = (
            db.query(Recommendation)
            .filter(Recommendation.id == payload.recommendation_id)
            .first()
        )
        if rec:
            rec.status = "converted_to_intervention"
            rec.linked_intervention_id = new_id
            rec.reviewed_at = now
            rec.reviewed_by = current_user.name

    record_audit_log(
        db,
        current_user,
        "CREATED_INTERVENTION",
        "intervention",
        code,
        f"Initiated preventive intervention: {iv.title}",
    )
    db.commit()
    db.refresh(iv)
    return InterventionOut.model_validate(iv)


@router.patch("/{intervention_id}", response_model=InterventionOut)
def update_intervention_status(
    intervention_id: str,
    payload: UpdateInterventionStatusIn,
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_INTERVENTION"])),
    db: Session = Depends(get_db),
):
    iv = db.query(Intervention).filter(Intervention.id == intervention_id).first()
    if not iv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Intervention {intervention_id} not found.",
        )
    enforce_department_access(current_user, iv.department_id)

    now = datetime.now(timezone.utc)
    iv.status = payload.status
    if payload.status == "completed":
        iv.actual_completion_date = payload.actual_completion_date or now.date().isoformat()
    if payload.status in {"approved", "in_progress", "completed"}:
        iv.approved_by = iv.approved_by or current_user.name
        iv.approved_at = iv.approved_at or now
    iv.updated_at = now

    updates = list(iv.progress_updates or [])
    updates.append(
        {
            "id": f"IPU-{uuid.uuid4().hex[:8].upper()}",
            "timestamp": now.isoformat(),
            "authorName": current_user.name,
            "statusAfter": payload.status,
            "note": payload.note.strip() or f"Status updated to {payload.status}.",
        }
    )
    iv.progress_updates = updates

    record_audit_log(
        db,
        current_user,
        "UPDATED_INTERVENTION",
        "intervention",
        iv.code,
        f"Status changed to {payload.status}. {payload.note}",
    )
    db.commit()
    db.refresh(iv)
    return InterventionOut.model_validate(iv)


@router.get("/{intervention_id}/metrics", response_model=InterventionMetricsOut)
def get_intervention_metrics(
    intervention_id: str,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_INTERVENTIONS"])),
    db: Session = Depends(get_db),
):
    iv = db.query(Intervention).filter(Intervention.id == intervention_id).first()
    if not iv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Intervention {intervention_id} not found.",
        )
    enforce_department_access(current_user, iv.department_id)

    stored = (
        db.query(InterventionMetric)
        .filter(InterventionMetric.intervention_id == iv.id)
        .first()
    )
    return _compute_intervention_metrics(db, iv, stored)

