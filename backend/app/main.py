import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from groq import Groq

# Importing .database first loads backend/.env for every module below.
from .database import SessionLocal, get_db
from .models import Student, User
from .schemas import StudentCreate, StudentOut, AssistantRequest
from .recommender import recommend_students
from .seed import seed_students
from .migrate import run_migrations
from .rate_limit import limiter
from .safety import router as safety_router
from .visibility import hidden_user_ids, visible
from .auth import bearer_scheme, get_current_user, get_jwt_secret
from .auth_routes import router as auth_router
from .admin import router as admin_router
from .connections import involving, router as connections_router

logger = logging.getLogger(__name__)

DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,https://campusconnect-three-rho.vercel.app"
)
DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"


def env_flag(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_jwt_secret()  # fail at startup, not on the first login
    run_migrations()
    if env_flag("SEED_DEMO_DATA"):
        with SessionLocal() as db:
            seed_students(db)
    yield


app = FastAPI(title="CampusConnect AI API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip().rstrip("/")
        for origin in os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS).split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(connections_router)
app.include_router(safety_router)
app.include_router(admin_router)


def require_reader(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Profiles are for verified students unless PUBLIC_PROFILES is enabled."""
    if not env_flag("PUBLIC_PROFILES"):
        return get_current_user(credentials, db)
    return get_current_user(credentials, db) if credentials else None


def owned_profile(db: Session, user: User) -> Student | None:
    return db.query(Student).filter(Student.owner_id == user.id).first()


def require_profile(db: Session, user: User) -> Student:
    student = owned_profile(db, user)
    if not student:
        raise HTTPException(status_code=404, detail="You have not created a student profile yet.")
    return student


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "CampusConnect AI"}


@app.get("/api/students", response_model=list[StudentOut])
def list_students(
    search: str = Query(default="", max_length=100),
    db: Session = Depends(get_db),
    viewer: User | None = Depends(require_reader),
):
    students = visible(db.query(Student).order_by(Student.id.desc()).all(), hidden_user_ids(db, viewer))
    if search.strip():
        term = search.lower().strip()
        students = [
            s for s in students
            if term in s.name.lower()
            or term in (s.course or "").lower()
            or term in (s.bio or "").lower()
            or any(term in x.lower() for x in (s.skills or []) + (s.interests or []))
        ]
    return students


@app.post("/api/students", response_model=StudentOut, status_code=201)
def create_student(
    payload: StudentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conflict = HTTPException(status_code=409, detail="You already have a student profile. Edit it instead.")
    if owned_profile(db, current_user):
        raise conflict
    student = Student(**payload.model_dump(), owner_id=current_user.id)
    db.add(student)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise conflict
    db.refresh(student)
    return student


# The /me routes must stay above /{student_id}.
@app.get("/api/students/me", response_model=StudentOut)
def get_my_profile(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return require_profile(db, current_user)


@app.put("/api/students/me", response_model=StudentOut)
def update_my_profile(
    payload: StudentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = require_profile(db, current_user)
    # Only replace fields the client sent, so an omitted avatar is kept.
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(student, field, value)
    db.commit()
    db.refresh(student)
    return student


@app.delete("/api/students/me", status_code=204)
def delete_my_profile(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db.delete(require_profile(db, current_user))
    involving(db, current_user.id).delete(synchronize_session=False)
    db.commit()
    return Response(status_code=204)


@app.get("/api/students/{student_id}", response_model=StudentOut)
def get_student(student_id: int, db: Session = Depends(get_db), viewer: User | None = Depends(require_reader)):
    student = db.get(Student, student_id)
    if not student or student.owner_id in hidden_user_ids(db, viewer):
        raise HTTPException(status_code=404, detail="Student not found")
    return student


def ranked_matches(db: Session, viewer: User | None, student_id: int, limit: int, teammates: bool = False):
    hidden = hidden_user_ids(db, viewer)
    target = db.get(Student, student_id)
    if not target or target.owner_id in hidden:
        raise HTTPException(status_code=404, detail="Student not found")
    candidates = visible(db.query(Student).all(), hidden)
    ranked = recommend_students(target, candidates, limit=limit, teammates=teammates)
    return [{"student": StudentOut.model_validate(x["student"]), "score": x["score"], "reason": x["reason"]} for x in ranked]


@app.get("/api/recommendations/{student_id}")
def recommendations(
    student_id: int, limit: int = Query(6, ge=1, le=20),
    db: Session = Depends(get_db), viewer: User | None = Depends(require_reader),
):
    return ranked_matches(db, viewer, student_id, limit)


@app.get("/api/teammates/{student_id}")
def teammates(
    student_id: int, limit: int = Query(6, ge=1, le=20),
    db: Session = Depends(get_db), viewer: User | None = Depends(require_reader),
):
    return ranked_matches(db, viewer, student_id, limit, teammates=True)


@app.post("/api/assistant")
def assistant(
    payload: AssistantRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return {
            "reply": "The AI assistant is not configured yet. Add GROQ_API_KEY to backend/.env. Your CampusConnect profiles and ML recommendations work without it."
        }

    busy = "You're sending messages too quickly. Please try again later."
    limiter.hit(f"ai-minute:{current_user.id}", limit=10, window=60, detail=busy)
    limiter.hit(f"ai-day:{current_user.id}", limit=100, window=86400, detail=busy)

    profile_context = ""
    student = owned_profile(db, current_user)
    if student:
        profile_context = (
            f"\nCurrent student profile: {student.name}; skills: {', '.join(student.skills or [])}; "
            f"interests: {', '.join(student.interests or [])}; goals: {', '.join(student.goals or [])}."
        )

    model = os.getenv("GROQ_MODEL") or DEFAULT_GROQ_MODEL
    # Reasoning tokens count toward the limit, so keep effort low and leave headroom.
    extra = {"reasoning_effort": "low"} if model.startswith("openai/gpt-oss") else {}
    try:
        client = Groq(api_key=api_key)
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": (
                    "You are CampusConnect's friendly campus collaboration assistant. "
                    "Help students discover communities, plan projects, and collaborate. "
                    "Do not invent student profiles or claim to have contacted anyone. "
                    "Keep answers practical and concise." + profile_context
                )},
                {"role": "user", "content": payload.message},
            ],
            temperature=0.6,
            max_completion_tokens=1500,
            **extra,
        )
        return {"reply": completion.choices[0].message.content or "I couldn't generate a response."}
    except Exception:
        logger.exception("AI provider request failed")
        raise HTTPException(status_code=502, detail="The AI assistant is unavailable right now. Please try again later.")
