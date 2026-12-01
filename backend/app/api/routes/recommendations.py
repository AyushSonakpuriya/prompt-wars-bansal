from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    PERMISSIONS,
    enforce_department_access,
    get_effective_department_scope,
    require_permission,
)
from app.database.connection import get_db
from app.models import Recommendation, User
from app.schemas import RecommendationActionIn, RecommendationOut
from app.services.intelligence import record_audit_log

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("", response_model=list[RecommendationOut])
def list_recommendations(
    departmentId: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_RECOMMENDATIONS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(Recommendation)
    if dept_scope:
        q = q.filter(Recommendation.department_id == dept_scope)
    items = q.order_by(Recommendation.created_at.desc()).all()
    return [RecommendationOut.model_validate(r) for r in items]


@router.patch("/{recommendation_id}", response_model=RecommendationOut)
def review_recommendation(
    recommendation_id: str,
    payload: RecommendationActionIn,
    current_user: User = Depends(require_permission(PERMISSIONS["REVIEW_RECOMMENDATION"])),
    db: Session = Depends(get_db),
):
    rec = db.query(Recommendation).filter(Recommendation.id == recommendation_id).first()
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recommendation {recommendation_id} not found.",
        )
    enforce_department_access(current_user, rec.department_id)

    rec.status = payload.status
    rec.reviewed_at = datetime.now(timezone.utc)
    rec.reviewed_by = current_user.name
    if payload.review_note is not None and payload.review_note.strip():
        rec.review_note = payload.review_note.strip()

    record_audit_log(
        db,
        current_user,
        f"RECOMMENDATION_{payload.status.upper()}",
        "recommendation",
        rec.code,
        payload.review_note or f"Marked {payload.status}.",
    )
    db.commit()
    db.refresh(rec)
    return RecommendationOut.model_validate(rec)

