"""Connection requests. Email addresses are shared only once a request is accepted.

A declined request still looks "sent" to the person who asked, so declining is private.
"""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import get_current_user
from .database import get_db
from .models import Connection, Student, User
from .rate_limit import limiter
from .schemas import StudentOut
from .visibility import hidden_user_ids

router = APIRouter(prefix="/api/connections", tags=["connections"])


def involving(db: Session, user_id: int):
    return db.query(Connection).filter(or_(Connection.low_user_id == user_id, Connection.high_user_id == user_id))


def other_id(connection: Connection, user_id: int) -> int:
    return connection.high_user_id if connection.low_user_id == user_id else connection.low_user_id


def find_target(db: Session, user: User, student_id: int) -> Student:
    student = db.get(Student, student_id)
    # A block looks the same as a missing profile, so it is not revealed.
    if not student or student.owner_id in hidden_user_ids(db, user):
        raise HTTPException(status_code=404, detail="Student not found")
    if student.owner_id is None:
        raise HTTPException(status_code=400, detail="This is a sample profile, so it can't receive requests.")
    if student.owner_id == user.id:
        raise HTTPException(status_code=400, detail="That's your own profile.")
    return student


def find_connection(db: Session, user_id: int, target_id: int) -> Connection | None:
    low, high = sorted((user_id, target_id))
    return db.query(Connection).filter_by(low_user_id=low, high_user_id=high).first()


def incoming(db: Session, user: User, student_id: int) -> Connection:
    connection = find_connection(db, user.id, find_target(db, user, student_id).owner_id)
    if not connection or connection.status != "pending" or connection.requester_id == user.id:
        raise HTTPException(status_code=404, detail="That request is no longer waiting.")
    return connection


@router.get("")
def list_connections(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = involving(db, user.id).order_by(Connection.id.desc()).all()
    ids = [other_id(row, user.id) for row in rows]
    students = {s.owner_id: s for s in db.query(Student).filter(Student.owner_id.in_(ids))}
    users = {u.id: u for u in db.query(User).filter(User.id.in_(ids))}
    hidden = hidden_user_ids(db, user)
    result = {"incoming": [], "outgoing": [], "accepted": []}
    for row in rows:
        them = other_id(row, user.id)
        if them not in students or them in hidden:
            continue
        entry = {"student": StudentOut.model_validate(students[them])}
        if row.status == "accepted":
            result["accepted"].append({**entry, "email": users[them].email})
        elif row.requester_id == user.id:
            if row.status != "withdrawn":
                result["outgoing"].append(entry)
        elif row.status == "pending":
            result["incoming"].append(entry)
    return result


@router.post("/{student_id}", status_code=204)
def send_request(student_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not db.query(Student).filter(Student.owner_id == user.id).first():
        raise HTTPException(status_code=400, detail="Create your profile first, so they can see who you are.")
    target = find_target(db, user, student_id)
    limiter.hit(f"connect:{user.id}", limit=30, window=86400,
                detail="You've sent a lot of requests today. Please try again tomorrow.")
    connection = find_connection(db, user.id, target.owner_id)
    if not connection:
        low, high = sorted((user.id, target.owner_id))
        db.add(Connection(low_user_id=low, high_user_id=high, requester_id=user.id))
    elif connection.requester_id == user.id:
        if connection.status == "withdrawn":
            connection.status = "declined"
    elif connection.status in ("pending", "declined"):
        # Both people have now asked.
        connection.status = "accepted"
    elif connection.status == "withdrawn":
        connection.requester_id, connection.status = user.id, "pending"
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="They just sent you a request. Check your requests.")
    return Response(status_code=204)


@router.post("/{student_id}/accept", status_code=204)
def accept_request(student_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    incoming(db, user, student_id).status = "accepted"
    db.commit()
    return Response(status_code=204)


@router.post("/{student_id}/decline", status_code=204)
def decline_request(student_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    incoming(db, user, student_id).status = "declined"
    db.commit()
    return Response(status_code=204)


@router.delete("/{student_id}", status_code=204)
def remove_connection(student_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Cancel a request you sent, or remove an accepted connection."""
    connection = find_connection(db, user.id, find_target(db, user, student_id).owner_id)
    if connection and connection.status == "accepted":
        db.delete(connection)
    elif connection and connection.requester_id == user.id:
        if connection.status == "pending":
            db.delete(connection)
        else:
            # Keep the record of a decline, so cancelling can't be used to ask again.
            connection.status = "withdrawn"
    db.commit()
    return Response(status_code=204)
