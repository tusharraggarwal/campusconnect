import os
import tempfile

# Configure before the app is imported. backend/.env never overrides these.
_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL") or f"sqlite:///{_tmp}/test.db"
os.environ["JWT_SECRET_KEY"] = "test-secret-" + "x" * 40
os.environ["UNIVERSITY_EMAIL_DOMAIN"] = "iilm.edu"
os.environ["GROQ_API_KEY"] = ""
os.environ["GROQ_MODEL"] = ""
os.environ["PUBLIC_PROFILES"] = ""
os.environ["SEED_DEMO_DATA"] = ""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import MetaData

from app import auth_routes
from app.database import engine
from app.main import app
from app.rate_limit import limiter


# The smallest profile the API accepts.
COMPLETE = {
    "name": "Test Student", "course": "B.Tech CSE", "year": "2nd Year",
    "skills": ["Python", "SQL"], "interests": ["AI", "Music"], "looking_for": "A teammate",
}


def drop_everything():
    metadata = MetaData()
    metadata.reflect(engine)
    metadata.drop_all(engine)


@pytest.fixture
def codes(monkeypatch):
    sent = {}
    monkeypatch.setattr(auth_routes, "send_verification_email", lambda to, code: sent.__setitem__(to, code))
    return sent


@pytest.fixture
def client(codes):
    drop_everything()
    limiter.clear()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def signup(client, codes):
    def _signup(email="student@iilm.edu", password="long-password-1", name="Test Student"):
        body = {"full_name": name, "email": email, "password": password}
        assert client.post("/api/auth/register", json=body).status_code == 201
        response = client.post("/api/auth/verify", json={**body, "code": codes[email]})
        assert response.status_code == 200, response.text
        return {"Authorization": "Bearer " + response.json()["access_token"]}

    return _signup
