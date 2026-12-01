from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from geoalchemy2.elements import WKTElement
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session, defer

from app.core.security import (
    PERMISSIONS,
    enforce_department_access,
    get_effective_department_scope,
    require_permission,
)
from app.database.connection import get_db
from app.models import Complaint, Department, Location, User
from app.schemas import ComplaintOut, CreateComplaintIn, PaginatedResponse
from app.services.intelligence import (
    INDORE_LOCALITY_COORDS,
    analyze_and_link_complaint,
    normalize_multilingual_tokens,
    record_audit_log,
)

router = APIRouter(prefix="/complaints", tags=["complaints"])


@router.get("", response_model=PaginatedResponse[ComplaintOut])
def list_complaints(
    search: str | None = None,
    departmentId: str | None = None,
    category: str | None = None,
    language: str | None = None,
    locality: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    repeatOnly: bool = False,
    dateFrom: str | None = None,
    dateTo: str | None = None,
    sortBy: str = "submittedAt",
    sortOrder: str = "desc",
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=10, ge=1, le=200),
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_COMPLAINTS"])),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(Complaint).options(
        defer(Complaint.embedding),
        defer(Complaint.geom),
        defer(Complaint.synthetic_scenario_tag),
    )

    if dept_scope:
        q = q.filter(Complaint.department_id == dept_scope)
    if category:
        q = q.filter(Complaint.category == category)
    if language:
        q = q.filter(Complaint.language == language)
    if locality:
        q = q.filter(Complaint.locality == locality)
    if status_filter:
        q = q.filter(Complaint.status == status_filter)
    if repeatOnly:
        q = q.filter(
            or_(Complaint.is_repeat_indicator.is_(True), Complaint.status == "reopened")
        )
    if dateFrom:
        dt_from = datetime.fromisoformat(f"{dateFrom}T00:00:00+00:00")
        q = q.filter(Complaint.submitted_at >= dt_from)
    if dateTo:
        dt_to = datetime.fromisoformat(f"{dateTo}T23:59:59+00:00")
        q = q.filter(Complaint.submitted_at <= dt_to)

    if search and search.strip():
        raw_q = search.strip()
        tokens = list(dict.fromkeys([raw_q.lower(), *normalize_multilingual_tokens(raw_q)]))[:6]
        like_clauses = []
        for tok in tokens:
            pattern = f"%{tok}%"
            like_clauses.extend(
                [
                    Complaint.reference_code.ilike(pattern),
                    Complaint.title.ilike(pattern),
                    Complaint.description.ilike(pattern),
                    Complaint.locality.ilike(pattern),
                    Complaint.category.ilike(pattern),
                    Complaint.department_name.ilike(pattern),
                ]
            )
        q = q.filter(or_(*like_clauses))

    sort_col_map = {
        "submittedAt": Complaint.submitted_at,
        "status": Complaint.status,
        "departmentName": Complaint.department_name,
        "locality": Complaint.locality,
    }
    sort_col = sort_col_map.get(sortBy, Complaint.submitted_at)
    q = q.order_by(asc(sort_col) if sortOrder == "asc" else desc(sort_col))

    total = q.count()
    items = q.offset((page - 1) * pageSize).limit(pageSize).all()

    return PaginatedResponse[ComplaintOut](
        items=[ComplaintOut.model_validate(c) for c in items],
        total=total,
        page=page,
        page_size=pageSize,
        data_source="api",
    )


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(
    complaint_id: str,
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_COMPLAINTS"])),
    db: Session = Depends(get_db),
):
    found = (
        db.query(Complaint)
        .options(
            defer(Complaint.embedding),
            defer(Complaint.geom),
            defer(Complaint.synthetic_scenario_tag),
        )
        .filter(or_(Complaint.id == complaint_id, Complaint.reference_code == complaint_id))
        .first()
    )
    if not found:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint {complaint_id} not found.",
        )
    enforce_department_access(current_user, found.department_id)
    return ComplaintOut.model_validate(found)


@router.post("", response_model=ComplaintOut, status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: CreateComplaintIn,
    current_user: User = Depends(require_permission(PERMISSIONS["CREATE_COMPLAINT"])),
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

    loc_row = db.query(Location).filter(Location.locality == payload.locality).first()
    default_ward, default_lat, default_lng = INDORE_LOCALITY_COORDS.get(
        payload.locality, ("Ward 01", 22.7196, 75.8577)
    )
    lat = loc_row.latitude if loc_row else default_lat
    lng = loc_row.longitude if loc_row else default_lng
    ward = payload.ward.strip() or (loc_row.ward if loc_row else default_ward)

    count = db.query(Complaint).count() + 1001
    new_id = f"CMP-{count}"
    while db.query(Complaint).filter(Complaint.id == new_id).first():
        count += 1
        new_id = f"CMP-{count}"
    ref_code = f"IND-2026-0{890 + count - 1001}"
    now = datetime.now(timezone.utc)

    new_complaint = Complaint(
        id=new_id,
        reference_code=ref_code,
        title=payload.title.strip(),
        description=payload.description.strip(),
        language=payload.language,
        department_id=dept.id,
        department_name=dept.name,
        category=payload.category.strip(),
        location_id=loc_row.id if loc_row else None,
        locality=payload.locality.strip(),
        ward=ward,
        latitude=lat,
        longitude=lng,
        geom=WKTElement(f"POINT({lng} {lat})", srid=4326),
        submitted_at=now,
        updated_at=now,
        status="open",
        priority=payload.priority,
        channel=payload.channel,
        cluster_id=None,
        is_repeat_indicator=False,
        is_exact_duplicate=False,
        duplicate_of_complaint_id=None,
        similarity_score=None,
        repeat_risk_score=None,
        repeat_risk_reason=None,
        similar_resolved_complaint_ids=[],
        resolution_history=[],
        timeline=[
            {
                "id": f"EVT-{count}-1",
                "timestamp": now.isoformat(),
                "type": "submitted",
                "title": f"Internal intake logged via {payload.channel}",
                "description": "Persisted to PostgreSQL and queued for semantic similarity linking.",
                "actor": current_user.name,
            }
        ],
    )
    db.add(new_complaint)
    db.flush()

    analyze_and_link_complaint(db, new_complaint)
    record_audit_log(
        db,
        current_user,
        "CREATED_COMPLAINT_RECORD",
        "complaint",
        new_complaint.reference_code,
        f"Logged internal grievance in {new_complaint.locality} ({new_complaint.department_id}).",
    )
    db.commit()
    db.refresh(new_complaint)
    return ComplaintOut.model_validate(new_complaint)

