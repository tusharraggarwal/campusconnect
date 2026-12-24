"""Moderation. Admins are the accounts listed in ADMIN_EMAILS; nobody is one by default."""
import logging

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from .auth import get_current_user
from .database import get_db
from .models import Connection, Report, Student, User

router = APIRouter(prefix="/api/admin", tags=["admin"])
logger = logging.getLogger(__name__)


def require_admin(user: User = Depends(get_current_user)) -> User:
    # 404, so the admin area is not advertised to anyone else.
    if not user.is_admin:
        raise HTTPException(status_code=404, detail="Not found")
    return user


def person(user: User, profile: Student | None) -> dict:
    return {
        "id": user.id,
        "name": profile.name if profile else user.full_name,
        "email": user.email,
        "joined": user.created_at.date().isoformat(),
        "suspended": user.is_suspended,
        "admin": user.is_admin,
        "profile": profile and {
            "course": profile.course, "year": profile.year, "bio": profile.bio,
            "looking_for": profile.looking_for, "skills": profile.skills or [],
            "interests": profile.interests or [], "goals": profile.goals or [],
        },
    }


@router.get("")
def overview(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    # Sign-ups that never confirmed their email are not accounts yet.
    users = db.query(User).filter(User.is_verified.is_(True)).order_by(User.id.desc()).all()
    profiles = {s.owner_id: s for s in db.query(Student).filter(Student.owner_id.is_not(None))}
    people = {u.id: person(u, profiles.get(u.id)) for u in users}
    links = dict(db.query(Connection.status, func.count()).group_by(Connection.status).all())
    reports = [
        {
            "id": r.id, "reason": r.reason, "details": r.details, "date": r.created_at.date().isoformat(),
            "reported": people[r.reported_id], "reporter": people[r.reporter_id],
        }
        for r in db.query(Report).order_by(Report.id.desc())
        if r.reported_id in people and r.reporter_id in people
    ]
    return {
        "stats": {
            "accounts": len(users),
            "profiles": sum(1 for u in users if u.id in profiles),
            "connections": links.get("accepted", 0),
            "waiting": links.get("pending", 0),
        },
        "reports": reports,
        "users": list(people.values()),
    }


def set_suspended(db: Session, admin: User, user_id: int, value: bool) -> Response:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="That account no longer exists.")
    if value and user.is_admin:
        raise HTTPException(status_code=400, detail="Admin accounts can't be suspended.")
    user.is_suspended = value
    db.commit()
    logger.info("Admin %s set suspended=%s on account %s", admin.id, value, user.id)
    return Response(status_code=204)


@router.post("/users/{user_id}/suspend", status_code=204)
def suspend(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return set_suspended(db, admin, user_id, True)


@router.post("/users/{user_id}/restore", status_code=204)
def restore(user_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return set_suspended(db, admin, user_id, False)


@router.delete("/reports/{report_id}", status_code=204)
def dismiss_report(report_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    db.query(Report).filter(Report.id == report_id).delete()
    db.commit()
    return Response(status_code=204)
