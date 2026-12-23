"""Blocking and reporting other students."""
import logging
import os
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from pydantic import BaseModel, StringConstraints
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import get_current_user, send_email
from .connections import find_connection
from .database import get_db
from .models import Block, Report, Student, User
from .rate_limit import limiter

router = APIRouter(prefix="/api", tags=["safety"])
logger = logging.getLogger(__name__)


class ReportRequest(BaseModel):
    reason: Literal["harassment", "spam", "fake", "inappropriate", "other"]
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] = ""
    block: bool = True


def account_behind(db: Session, user: User, student_id: int) -> int:
    # Deliberately ignores blocks, so someone who blocked you can still be reported.
    student = db.get(Student, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    if student.owner_id is None:
        raise HTTPException(status_code=400, detail="This is a sample profile.")
    if student.owner_id == user.id:
        raise HTTPException(status_code=400, detail="That's your own profile.")
    return student.owner_id


def add_block(db: Session, user: User, target_id: int) -> None:
    if db.query(Block).filter_by(blocker_id=user.id, blocked_id=target_id).first():
        return
    db.add(Block(blocker_id=user.id, blocked_id=target_id))
    connection = find_connection(db, user.id, target_id)
    if connection:
        # Keep your own declined request on record, or block then unblock would let you ask again.
        declined = connection.status in ("declined", "withdrawn") and connection.requester_id == user.id
        if not declined:
            db.delete(connection)


def commit_block(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # A second click got there first.


@router.get("/blocks")
def list_blocks(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(Block).filter(Block.blocker_id == user.id).order_by(Block.id.desc()).all()
    ids = [row.blocked_id for row in rows]
    names = {u.id: u.full_name for u in db.query(User).filter(User.id.in_(ids))}
    names.update({s.owner_id: s.name for s in db.query(Student).filter(Student.owner_id.in_(ids))})
    return [{"id": row.id, "name": names[row.blocked_id]} for row in rows]


@router.post("/blocks/{student_id}", status_code=204)
def block_student(student_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    add_block(db, user, account_behind(db, user, student_id))
    commit_block(db)
    return Response(status_code=204)


@router.delete("/blocks/{block_id}", status_code=204)
def unblock(block_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.query(Block).filter(Block.id == block_id, Block.blocker_id == user.id).delete()
    db.commit()
    return Response(status_code=204)


def notify_moderator(subject: str, text: str) -> None:
    recipient = os.getenv("REPORT_EMAIL")
    if not recipient:
        return
    try:
        send_email(recipient, subject, text)
    except Exception:
        logger.exception("Could not email a report; it is saved in the reports table")


@router.post("/reports/{student_id}", status_code=204)
def report_student(
    student_id: int,
    payload: ReportRequest,
    tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    target_id = account_behind(db, user, student_id)
    limiter.hit(f"report:{user.id}", limit=10, window=86400,
                detail="You've sent a lot of reports today. Please try again tomorrow.")
    report = Report(reporter_id=user.id, reported_id=target_id, reason=payload.reason, details=payload.details)
    db.add(report)
    if payload.block:
        add_block(db, user, target_id)
    db.commit()
    tasks.add_task(
        notify_moderator,
        f"CampusConnect report #{report.id}: {payload.reason}",
        f"Reported: {db.get(User, target_id).email} (profile {student_id})\n"
        f"Reported by: {user.email}\n"
        f"Reason: {payload.reason}\n\n{payload.details or 'No details given.'}",
    )
    return Response(status_code=204)
