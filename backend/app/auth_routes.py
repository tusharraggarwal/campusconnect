import logging
import os
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import or_, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import (
    create_access_token, get_current_user, hash_code, hash_password,
    send_reset_email, send_verification_email, verify_password,
)
from .database import get_db
from .models import Block, Connection, EmailVerification, Report, Student, User
from .rate_limit import limiter
from .auth_schemas import (
    DeleteAccountRequest, ForgotPasswordRequest, LoginRequest, RegisterRequest, ResetPasswordRequest, TokenResponse, UserOut, VerifyEmailRequest,
)

router = APIRouter(prefix="/api/auth", tags=["authentication"])
ALLOWED_DOMAIN = os.getenv("UNIVERSITY_EMAIL_DOMAIN", "iilm.edu").lower()
logger = logging.getLogger(__name__)
MAX_CODE_ATTEMPTS = 5


def find_code(db: Session, user: User, purpose: str = "verify") -> EmailVerification | None:
    return db.query(EmailVerification).filter_by(user_id=user.id, purpose=purpose).first()


def new_code(db: Session, user: User, purpose: str = "verify") -> str:
    """Replace any earlier code of the same kind. The caller commits."""
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.query(EmailVerification).filter_by(user_id=user.id, purpose=purpose).delete()
    db.add(EmailVerification(
        user_id=user.id,
        code_hash=hash_code(code),
        purpose=purpose,
        expires_at=datetime.utcnow() + timedelta(minutes=10),
        attempts=0,
    ))
    return code


def count_attempt(db: Session, record: EmailVerification) -> bool:
    """Count in one statement so parallel guesses cannot exceed the cap."""
    counted = db.execute(
        update(EmailVerification)
        .where(EmailVerification.id == record.id, EmailVerification.attempts < MAX_CODE_ATTEMPTS)
        .values(attempts=EmailVerification.attempts + 1)
    )
    db.commit()
    return counted.rowcount == 1


def send_code_or_fail(db: Session, user: User) -> None:
    limiter.hit(
        f"otp:{user.email}", limit=5, window=3600,
        detail="Too many verification codes requested. Try again in an hour.",
    )
    try:
        send_verification_email(user.email, new_code(db, user))
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Could not send verification email")
        raise HTTPException(status_code=503, detail="Could not send verification email. Please try again later.")


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    if email.rsplit("@", 1)[-1] != ALLOWED_DOMAIN:
        raise HTTPException(status_code=400, detail=f"Use your university email ending in @{ALLOWED_DOMAIN}.")
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        if existing.is_verified:
            raise HTTPException(status_code=409, detail="An account with this email already exists. Please log in.")
        latest = find_code(db, existing)
        if latest and latest.created_at > datetime.utcnow() - timedelta(seconds=60):
            raise HTTPException(status_code=429, detail="Please wait one minute before requesting another code.")
        send_code_or_fail(db, existing)
        return {"message": "A new verification code has been sent.", "email": email}

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        is_verified=False,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Registration already in progress. Please wait a moment.")
    send_code_or_fail(db, user)
    return {"message": "Verification code sent to your university email.", "email": email}


@router.post("/verify", response_model=TokenResponse)
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found. Register first.")
    if user.is_verified:
        # Never issue a token here: no code or password has been checked.
        raise HTTPException(status_code=400, detail="This email is already verified. Please log in.")
    record = find_code(db, user)
    if not record:
        raise HTTPException(status_code=400, detail="No active verification code. Request a new one.")
    if record.expires_at < datetime.utcnow():
        db.delete(record)
        db.commit()
        raise HTTPException(status_code=400, detail="Verification code expired. Request a new one.")
    if not count_attempt(db, record):
        raise HTTPException(status_code=429, detail="Too many incorrect attempts. Request a new code.")
    if not secrets.compare_digest(record.code_hash, hash_code(payload.code)):
        raise HTTPException(status_code=400, detail="Incorrect verification code.")
    user.full_name = payload.full_name
    user.password_hash = hash_password(payload.password)
    user.is_verified = True
    db.delete(record)
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user.id, user.token_version), "user": user}


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    limiter.hit(
        f"login:{email}", limit=10, window=900,
        detail="Too many login attempts. Try again in a few minutes.",
    )
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Verify your university email before logging in.")
    if user.is_suspended:
        raise HTTPException(status_code=403, detail="This account has been suspended.")
    limiter.reset(f"login:{email}")
    return {"access_token": create_access_token(user.id, user.token_version), "user": user}


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/resend-verification")
def resend_verification(email: str, db: Session = Depends(get_db)):
    normalized = email.strip().lower()
    user = db.query(User).filter(User.email == normalized).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found. Register first.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="This email is already verified.")
    latest = find_code(db, user)
    if latest and latest.created_at > datetime.utcnow() - timedelta(seconds=60):
        raise HTTPException(status_code=429, detail="Please wait one minute before requesting another code.")
    send_code_or_fail(db, user)
    return {"message": "A new verification code has been sent."}


def deliver_reset_code(email: str, code: str) -> None:
    try:
        send_reset_email(email, code)
    except Exception:
        logger.exception("Could not send password reset email")


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    # Limited before the lookup, and sent after the reply, so that known and
    # unknown addresses get the same answer.
    limiter.hit(f"reset:{email}", limit=5, window=3600,
                detail="Too many reset codes requested. Try again in an hour.")
    user = db.query(User).filter(User.email == email, User.is_verified.is_(True), User.is_suspended.is_(False)).first()
    if user:
        code = new_code(db, user, "reset")
        db.commit()
        tasks.add_task(deliver_reset_code, email, code)
    return {"message": "If that email has an account, a reset code is on its way."}


@router.post("/reset-password", response_model=TokenResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    # One message for every failure, so it does not reveal which accounts exist.
    invalid = HTTPException(status_code=400, detail="That code is wrong or has expired. Request a new one.")
    user = db.query(User).filter(User.email == email, User.is_verified.is_(True), User.is_suspended.is_(False)).first()
    record = find_code(db, user, "reset") if user else None
    if not record or record.expires_at < datetime.utcnow() or not count_attempt(db, record):
        raise invalid
    if not secrets.compare_digest(record.code_hash, hash_code(payload.code)):
        raise invalid
    user.password_hash = hash_password(payload.password)
    user.token_version += 1
    db.delete(record)
    db.commit()
    db.refresh(user)
    limiter.reset(f"login:{email}")
    return {"access_token": create_access_token(user.id, user.token_version), "user": user}


@router.delete("/me", status_code=204)
def delete_account(
    payload: DeleteAccountRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Permanently remove the account and everything stored about it."""
    limiter.hit(f"delete:{user.id}", limit=5, window=3600,
                detail="Too many attempts. Try again in an hour.")
    # Not 401: that would look like an expired login.
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=400, detail="That password is wrong.")
    # Deleted explicitly because SQLite does not enforce the cascades.
    for model, columns in (
        (Connection, (Connection.low_user_id, Connection.high_user_id)),
        (Block, (Block.blocker_id, Block.blocked_id)),
        (Report, (Report.reporter_id, Report.reported_id)),
        (EmailVerification, (EmailVerification.user_id,)),
        (Student, (Student.owner_id,)),
    ):
        db.query(model).filter(or_(*(column == user.id for column in columns))).delete(synchronize_session=False)
    db.delete(user)
    db.commit()
