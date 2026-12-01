import uuid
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
from app.models import RootCauseHypothesis, User
from app.schemas import HypothesisReviewIn, RootCauseHypothesisOut
from app.services.intelligence import record_audit_log

router = APIRouter(prefix="/hypotheses", tags=["hypotheses"])


@router.get("", response_model=list[RootCauseHypothesisOut])
def list_hypotheses(
    departmentId: str | None = None,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_HYPOTHESES"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(RootCauseHypothesis)
    if dept_scope:
        q = q.filter(RootCauseHypothesis.department_id == dept_scope)
    items = q.order_by(RootCauseHypothesis.generated_at.desc()).all()
    return [RootCauseHypothesisOut.model_validate(h) for h in items]


@router.get("/{hypothesis_id}", response_model=RootCauseHypothesisOut)
def get_hypothesis(
    hypothesis_id: str,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_HYPOTHESES"])),
    db: Session = Depends(get_db),
):
    hyp = db.query(RootCauseHypothesis).filter(RootCauseHypothesis.id == hypothesis_id).first()
    if not hyp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Hypothesis {hypothesis_id} not found.",
        )
    enforce_department_access(current_user, hyp.department_id)
    return RootCauseHypothesisOut.model_validate(hyp)


@router.patch("/{hypothesis_id}/review", response_model=RootCauseHypothesisOut)
def review_hypothesis(
    hypothesis_id: str,
    payload: HypothesisReviewIn,
    current_user: User = Depends(require_permission(PERMISSIONS["REVIEW_HYPOTHESIS"])),
    db: Session = Depends(get_db),
):
    hyp = db.query(RootCauseHypothesis).filter(RootCauseHypothesis.id == hypothesis_id).first()
    if not hyp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Hypothesis {hypothesis_id} not found.",
        )
    enforce_department_access(current_user, hyp.department_id)

    now = datetime.now(timezone.utc)
    hyp.review_status = payload.status
    if payload.modified_statement and payload.modified_statement.strip():
        hyp.hypothesis_statement = payload.modified_statement.strip()
    if payload.modified_probable_cause and payload.modified_probable_cause.strip():
        hyp.probable_cause = payload.modified_probable_cause.strip()

    if payload.status in {"accepted", "modified"}:
        hyp.verified_finding_note = (
            payload.note.strip() or hyp.verified_finding_note or "Verified during officer review."
        )
    else:
        hyp.verified_finding_note = None

    hyp.reviewed_at = now
    hyp.reviewed_by = current_user.name

    notes = list(hyp.review_notes or [])
    notes.append(
        {
            "id": f"HNOTE-{uuid.uuid4().hex[:8].upper()}",
            "authorName": current_user.name,
            "authorRole": current_user.role,
            "action": payload.status,
            "note": payload.note.strip() or f"Status updated to {payload.status}.",
            "timestamp": now.isoformat(),
        }
    )
    hyp.review_notes = notes

    record_audit_log(
        db,
        current_user,
        f"HYPOTHESIS_{payload.status.upper()}",
        "hypothesis",
        hyp.id,
        f"Officer review recorded ({hyp.code}): {payload.note or payload.status}",
    )
    db.commit()
    db.refresh(hyp)
    return RootCauseHypothesisOut.model_validate(hyp)

