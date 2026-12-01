import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    PERMISSIONS,
    get_current_user,
    get_effective_department_scope,
    hash_password,
    require_permission,
)
from app.database.connection import get_db
from app.models import AuditLog, Department, Notification, User
from app.schemas import (
    AuditLogEntryOut,
    CreateDepartmentIn,
    CreateUserIn,
    DepartmentOut,
    NotificationItemOut,
    SystemSettingsStateOut,
    UpdateDepartmentIn,
    UpdateUserIn,
    UserOut,
)
from app.services.intelligence import has_real_gemini_key, record_audit_log
from app.core.config import settings

router = APIRouter(tags=["admin"])


# --- Departments ---
@router.get("/departments", response_model=list[DepartmentOut])
def list_departments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    depts = db.query(Department).order_by(Department.created_at.asc()).all()
    return [DepartmentOut.model_validate(d) for d in depts]


@router.post("/departments", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: CreateDepartmentIn,
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_DEPARTMENTS"])),
    db: Session = Depends(get_db),
):
    clean_code = re.sub(r"[^A-Z0-9]", "", payload.code.upper())
    dept_id = f"DEPT-{clean_code}"
    if db.query(Department).filter((Department.id == dept_id) | (Department.code == clean_code)).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Department code {clean_code} already exists.",
        )

    dept = Department(
        id=dept_id,
        code=clean_code,
        name=payload.name.strip(),
        description=payload.description.strip(),
        categories=payload.categories,
        head_officer_name=payload.head_officer_name.strip(),
        is_active=True,
        assigned_user_count=0,
        created_at=datetime.now(timezone.utc),
    )
    db.add(dept)
    record_audit_log(
        db, current_user, "CREATED_DEPARTMENT", "department", dept.id, f"Created department {dept.name}."
    )
    db.commit()
    db.refresh(dept)
    return DepartmentOut.model_validate(dept)


@router.patch("/departments/{dept_id}", response_model=DepartmentOut)
def update_department(
    dept_id: str,
    payload: UpdateDepartmentIn,
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_DEPARTMENTS"])),
    db: Session = Depends(get_db),
):
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Department {dept_id} not found.",
        )

    if payload.name is not None:
        dept.name = payload.name.strip()
    if payload.description is not None:
        dept.description = payload.description.strip()
    if payload.categories is not None:
        dept.categories = payload.categories
    if payload.head_officer_name is not None:
        dept.head_officer_name = payload.head_officer_name.strip()
    if payload.is_active is not None:
        dept.is_active = payload.is_active

    record_audit_log(
        db,
        current_user,
        "UPDATED_DEPARTMENT",
        "department",
        dept.id,
        f"Updated department settings for {dept.name}.",
    )
    db.commit()
    db.refresh(dept)
    return DepartmentOut.model_validate(dept)


# --- Users ---
@router.get("/users", response_model=list[UserOut])
def list_users(
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_USERS"])),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: CreateUserIn,
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_USERS"])),
    db: Session = Depends(get_db),
):
    email_norm = payload.email.strip().lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Account {email_norm} already exists.",
        )

    dept = (
        db.query(Department).filter(Department.id == payload.department_id).first()
        if payload.role == "department_officer" and payload.department_id
        else None
    )
    now = datetime.now(timezone.utc)
    user_id = f"USR-{uuid.uuid4().hex[:8].upper()}"

    new_user = User(
        id=user_id,
        name=payload.name.strip(),
        email=email_norm,
        password_hash=hash_password("demo1234"),
        role=payload.role,
        department_id=dept.id if dept else None,
        department_name=dept.name if dept else None,
        designation=payload.designation.strip(),
        is_active=True,
        last_login_at=None,
        created_at=now,
    )
    db.add(new_user)
    if dept:
        dept.assigned_user_count = (dept.assigned_user_count or 0) + 1

    record_audit_log(
        db,
        current_user,
        "CREATED_USER",
        "user",
        new_user.id,
        f"Created account {new_user.email} with role {new_user.role}.",
    )
    db.commit()
    db.refresh(new_user)
    return UserOut.model_validate(new_user)


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: str,
    payload: UpdateUserIn,
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_USERS"])),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User {user_id} not found.",
        )

    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.designation is not None:
        user.designation = payload.designation.strip()
    if payload.is_active is not None:
        user.is_active = payload.is_active

    next_role = payload.role if payload.role is not None else user.role
    user.role = next_role
    if next_role == "department_officer":
        next_dept_id = (
            payload.department_id if payload.department_id is not None else user.department_id
        )
        dept = (
            db.query(Department).filter(Department.id == next_dept_id).first()
            if next_dept_id
            else None
        )
        user.department_id = dept.id if dept else None
        user.department_name = dept.name if dept else None
    else:
        user.department_id = None
        user.department_name = None

    record_audit_log(
        db,
        current_user,
        "UPDATED_USER",
        "user",
        user.id,
        f"Updated user {user.email} (active={user.is_active}, role={user.role}).",
    )
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


# --- Audit Logs, Notifications & Settings ---
@router.get("/audit-logs", response_model=list[AuditLogEntryOut])
def list_audit_logs(
    current_user: User = Depends(require_permission(PERMISSIONS["VIEW_AUDIT_LOGS"])),
    db: Session = Depends(get_db),
):
    logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(250).all()
    return [AuditLogEntryOut.model_validate(entry) for entry in logs]


@router.get("/notifications", response_model=list[NotificationItemOut])
def list_notifications(
    departmentId: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    dept_scope = get_effective_department_scope(current_user, departmentId)
    q = db.query(Notification)
    if dept_scope:
        q = q.filter(
            (Notification.department_id == dept_scope) | (Notification.department_id.is_(None))
        )
    items = q.order_by(Notification.created_at.desc()).all()
    return [NotificationItemOut.model_validate(n) for n in items]


@router.get("/settings", response_model=SystemSettingsStateOut)
def get_settings_state(
    current_user: User = Depends(require_permission(PERMISSIONS["MANAGE_SETTINGS"])),
):
    gemini_ready = has_real_gemini_key()
    embed_label = (
        f"gemini-embedding-001 ({settings.EMBEDDING_DIMENSION}-dim, pgvector HNSW)"
        if gemini_ready
        else f"{settings.EMBEDDING_MODEL_NAME} / lexical-fallback ({settings.EMBEDDING_DIMENSION}-dim, pgvector)"
    )
    return SystemSettingsStateOut(
        intelligence_mode="fastapi_connected",
        api_base_url_configured=True,
        semantic_model_name=embed_label,
        anomaly_engine_status="online",
        llm_explanation_engine_status="online" if gemini_ready else "simulated",
        default_city_focus="Indore, Madhya Pradesh, India",
        repeat_risk_threshold_note=(
            "Repeat-risk scores, cosine similarity, and statistical spike detection run server-side "
            "via FastAPI + Supabase pgvector/PostGIS."
        ),
    )

