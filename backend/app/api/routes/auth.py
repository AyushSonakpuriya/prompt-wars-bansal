from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.security import create_access_token, get_current_user, verify_password
from app.database.connection import get_db
from app.models import User
from app.schemas import AuthSessionOut, LoginCredentialsIn, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=AuthSessionOut)
def login(payload: LoginCredentialsIn, db: Session = Depends(get_db)):
    identifier = payload.identifier.strip().lower()
    if not identifier or not payload.password.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email/username and password are required.",
        )

    matched = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.email) == identifier,
                func.lower(User.email).like(f"{identifier}@%"),
            )
        )
        .first()
    )
    if not matched and identifier in {"admin", "officer", "analyst"}:
        role_map = {
            "admin": "system_admin",
            "officer": "department_officer",
            "analyst": "analyst",
        }
        matched = (
            db.query(User)
            .filter(User.role == role_map[identifier], User.is_active.is_(True))
            .first()
        )

    if not matched or not verify_password(payload.password, matched.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password.",
        )

    if not matched.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated by an administrator.",
        )

    matched.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(matched)

    token = create_access_token(matched)
    return AuthSessionOut(
        user=UserOut.model_validate(matched),
        token=token,
        is_mock_session=False,
    )


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)

