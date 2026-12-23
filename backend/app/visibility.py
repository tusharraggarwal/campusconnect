"""Who is hidden from whom: suspended accounts from all, blocked pairs from each other."""
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .models import Block, Student, User


def hidden_user_ids(db: Session, user: User | None) -> set[int]:
    suspended = {row.id for row in db.query(User.id).filter(User.is_suspended.is_(True))}
    if user is None:
        return suspended
    rows = db.query(Block).filter(or_(Block.blocker_id == user.id, Block.blocked_id == user.id))
    return suspended | {row.blocked_id if row.blocker_id == user.id else row.blocker_id for row in rows}


def visible(students: list[Student], hidden: set[int]) -> list[Student]:
    return [s for s in students if s.owner_id not in hidden]
