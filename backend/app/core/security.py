from datetime import datetime, timedelta, timezone
from typing import Callable

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.connection import get_db
from app.models import User

bearer_scheme = HTTPBearer(auto_error=False)

PERMISSIONS = {
    "VIEW_DASHBOARD": "view:dashboard",
    "VIEW_ALL_DEPARTMENTS_DATA": "view:all_departments_data",
    "VIEW_COMPLAINTS": "view:complaints",
    "CREATE_COMPLAINT": "create:complaint",
    "VIEW_CLUSTERS": "view:clusters",
    "VIEW_HYPOTHESES": "view:hypotheses",
    "REVIEW_HYPOTHESIS": "review:hypothesis",
    "VIEW_GEOGRAPHIC": "view:geographic",
    "VIEW_RESOLUTION_QUALITY": "view:resolution_quality",
    "VIEW_RECOMMENDATIONS": "view:recommendations",
    "REVIEW_RECOMMENDATION": "review:recommendation",
    "VIEW_INTERVENTIONS": "view:interventions",
    "MANAGE_INTERVENTION": "manage:intervention",
    "VIEW_ANALYTICS": "view:analytics",
    "VIEW_DEPARTMENT_PERFORMANCE": "view:department_performance",
    "VIEW_TREND_ANALYSIS": "view:trend_analysis",
    "MANAGE_USERS": "manage:users",
    "MANAGE_DEPARTMENTS": "manage:departments",
    "VIEW_AUDIT_LOGS": "view:audit_logs",
    "MANAGE_SETTINGS": "manage:settings",
}

ROLE_PERMISSIONS: dict[str, set[str]] = {
    "system_admin": set(PERMISSIONS.values()),
    "department_officer": {
        PERMISSIONS["VIEW_DASHBOARD"],
        PERMISSIONS["VIEW_COMPLAINTS"],
        PERMISSIONS["CREATE_COMPLAINT"],
        PERMISSIONS["VIEW_CLUSTERS"],
        PERMISSIONS["VIEW_HYPOTHESES"],
        PERMISSIONS["REVIEW_HYPOTHESIS"],
        PERMISSIONS["VIEW_GEOGRAPHIC"],
        PERMISSIONS["VIEW_RESOLUTION_QUALITY"],
        PERMISSIONS["VIEW_RECOMMENDATIONS"],
        PERMISSIONS["REVIEW_RECOMMENDATION"],
        PERMISSIONS["VIEW_INTERVENTIONS"],
        PERMISSIONS["MANAGE_INTERVENTION"],
        PERMISSIONS["VIEW_ANALYTICS"],
        PERMISSIONS["VIEW_TREND_ANALYSIS"],
    },
    "analyst": {
        PERMISSIONS["VIEW_DASHBOARD"],
        PERMISSIONS["VIEW_ALL_DEPARTMENTS_DATA"],
        PERMISSIONS["VIEW_COMPLAINTS"],
        PERMISSIONS["VIEW_CLUSTERS"],
        PERMISSIONS["VIEW_HYPOTHESES"],
        PERMISSIONS["VIEW_GEOGRAPHIC"],
        PERMISSIONS["VIEW_RESOLUTION_QUALITY"],
        PERMISSIONS["VIEW_RECOMMENDATIONS"],
        PERMISSIONS["VIEW_INTERVENTIONS"],
        PERMISSIONS["VIEW_ANALYTICS"],
        PERMISSIONS["VIEW_DEPARTMENT_PERFORMANCE"],
        PERMISSIONS["VIEW_TREND_ANALYSIS"],
    },
}


def hash_password(plain_password: str) -> str:
    return bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.id,
        "email": user.email,
        "role": user.role,
        "department_id": user.department_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc


def has_permission(user: User, permission: str) -> bool:
    if not user or not user.is_active:
        return False
    return permission in ROLE_PERMISSIONS.get(user.role, set())


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header missing.",
        )

    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token subject missing.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account no longer exists.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is deactivated.",
        )
    return user


def require_permission(permission: str) -> Callable[[User], User]:
    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if not has_permission(current_user, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission '{permission}' is required for this operation.",
            )
        return current_user

    return _checker


def get_effective_department_scope(
    user: User, requested_department_id: str | None = None
) -> str | None:
    if has_permission(user, PERMISSIONS["VIEW_ALL_DEPARTMENTS_DATA"]):
        return requested_department_id or None
    return user.department_id


def enforce_department_access(user: User, entity_department_id: str | None) -> None:
    if has_permission(user, PERMISSIONS["VIEW_ALL_DEPARTMENTS_DATA"]):
        return
    if entity_department_id and user.department_id != entity_department_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied for records outside your assigned department.",
        )

