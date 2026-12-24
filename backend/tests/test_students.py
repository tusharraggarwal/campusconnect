from types import SimpleNamespace

import pytest
from conftest import COMPLETE

from app import main
from app.database import SessionLocal
from app.models import Student
from app.recommender import recommend_students

PROFILE = {**COMPLETE, "name": "Asha", "bio": "Python developer"}


def test_profiles_need_login_unless_public(client, monkeypatch):
    for path in ["/api/students", "/api/students/1", "/api/recommendations/1", "/api/teammates/1"]:
        assert client.get(path).status_code == 401, path
    monkeypatch.setenv("PUBLIC_PROFILES", "true")
    assert client.get("/api/students").status_code == 200


def test_no_demo_data_by_default(client, signup):
    assert client.get("/api/students", headers=signup()).json() == []


def test_one_profile_per_user_with_edit_and_delete(client, signup):
    mine, other = signup(), signup("other@iilm.edu")
    assert client.get("/api/students/me", headers=mine).status_code == 404
    assert client.post("/api/students", json=PROFILE, headers=mine).status_code == 201
    assert client.post("/api/students", json=PROFILE, headers=mine).status_code == 409
    assert client.put("/api/students/me", json={**PROFILE, "name": "Other"}, headers=other).status_code == 404
    updated = client.put("/api/students/me", json={**PROFILE, "name": "Asha R"}, headers=mine)
    assert updated.json()["name"] == "Asha R"
    assert client.delete("/api/students/me", headers=mine).status_code == 204
    assert client.get("/api/students/me", headers=mine).status_code == 404


@pytest.mark.parametrize("change", [
    {"name": "  "},
    {"course": ""},
    {"year": " "},
    {"looking_for": ""},
    {"skills": ["Python"]},
    {"skills": ["Python", "python"]},
    {"interests": []},
    {"bio": "a" * 1001},
    {"skills": [f"skill {i}" for i in range(21)]},
    {"skills": ["x" * 51, "SQL"]},
    {"avatar": "https://tracker.example/p.png"},
    {"avatar": "http://i.pravatar.cc/1"},
])
def test_profile_validation(client, signup, change):
    assert client.post("/api/students", json={**PROFILE, **change}, headers=signup()).status_code == 422


def test_legacy_rows_still_load(client, signup):
    headers = signup()
    with SessionLocal() as db:
        db.add(Student(name="Old", bio="a" * 5000, avatar="https://tracker.example/p.png"))
        db.commit()
    [row] = client.get("/api/students", headers=headers).json()
    assert row["avatar"] == "" and len(row["bio"]) == 5000


def test_recommendation_limit(client, signup):
    headers = signup()
    assert client.get("/api/recommendations/1?limit=-1", headers=headers).status_code == 422


def test_recommender_handles_profiles_without_words():
    blank = lambda i: SimpleNamespace(
        id=i, bio="", skills=[], interests=[], goals=[], looking_for="", course="")
    assert recommend_students(blank(1), [blank(1), blank(2)])[0]["score"] == 0


def test_assistant_model_limit_and_errors(client, signup, monkeypatch):
    headers, calls = signup(), []

    class FakeGroq:
        def __init__(self, api_key):
            self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))

        def create(self, **kwargs):
            calls.append(kwargs)
            if kwargs["messages"][1]["content"] == "fail":
                raise RuntimeError("secret provider detail")
            message = SimpleNamespace(content="hello")
            return SimpleNamespace(choices=[SimpleNamespace(message=message)])

    monkeypatch.setattr(main, "Groq", FakeGroq)
    monkeypatch.setenv("GROQ_API_KEY", "test")
    ask = lambda text: client.post("/api/assistant", json={"message": text}, headers=headers)
    assert ask("hi").json() == {"reply": "hello"}
    assert calls[0]["model"] == "openai/gpt-oss-120b"
    failed = ask("fail")
    assert failed.status_code == 502 and "secret" not in failed.text
    for _ in range(8):
        assert ask("hi").status_code == 200
    assert ask("hi").status_code == 429


def test_space_avatar_is_saved(client, signup):
    headers = signup()
    created = client.post("/api/students", json={**PROFILE, "avatar": "space:rocket"}, headers=headers)
    assert created.json()["avatar"] == "space:rocket"
    bad = client.put("/api/students/me", json={**PROFILE, "avatar": "space:nope"}, headers=headers)
    assert bad.status_code == 422
