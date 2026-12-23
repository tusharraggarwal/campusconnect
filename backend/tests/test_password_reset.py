from datetime import datetime, timedelta

import pytest

from app import auth_routes
from app.database import SessionLocal
from app.models import EmailVerification

EMAIL = "asha@iilm.edu"
NEW = "brand-new-password"


@pytest.fixture
def resets(monkeypatch):
    sent = {}
    monkeypatch.setattr(auth_routes, "send_reset_email", lambda to, code: sent.__setitem__(to, code))
    return sent


def forgot(client, email=EMAIL):
    return client.post("/api/auth/forgot-password", json={"email": email})


def reset(client, code, email=EMAIL):
    return client.post("/api/auth/reset-password", json={"email": email, "code": code, "password": NEW})


def login(client, password):
    return client.post("/api/auth/login", json={"email": EMAIL, "password": password}).status_code


def wrong(code):
    return "000000" if code != "000000" else "111111"


def test_reset_changes_password_and_signs_out_old_logins(client, signup, resets):
    old = signup(EMAIL, "long-password-1")
    assert forgot(client).status_code == 200
    response = reset(client, resets[EMAIL])
    assert response.status_code == 200, response.text
    assert client.get("/api/auth/me", headers=old).status_code == 401
    new = {"Authorization": "Bearer " + response.json()["access_token"]}
    assert client.get("/api/auth/me", headers=new).status_code == 200
    assert login(client, "long-password-1") == 401
    assert login(client, NEW) == 200
    # A code works once.
    assert reset(client, resets[EMAIL]).status_code == 400


def test_unknown_and_known_emails_look_the_same(client, signup, resets):
    signup(EMAIL)
    known, unknown = forgot(client), forgot(client, "nobody@iilm.edu")
    assert (known.status_code, known.json()) == (unknown.status_code, unknown.json())
    assert list(resets) == [EMAIL]
    bad = reset(client, wrong(resets[EMAIL])), reset(client, "123456", "nobody@iilm.edu")
    assert bad[0].json() == bad[1].json()


def test_guesses_requests_and_age_are_limited(client, signup, resets):
    signup(EMAIL)
    forgot(client)
    for _ in range(5):
        assert reset(client, wrong(resets[EMAIL])).status_code == 400
    assert reset(client, resets[EMAIL]).status_code == 400
    forgot(client)
    with SessionLocal() as db:
        db.query(EmailVerification).update({"expires_at": datetime.utcnow() - timedelta(seconds=1)})
        db.commit()
    assert reset(client, resets[EMAIL]).status_code == 400
    assert [forgot(client).status_code for _ in range(4)] == [200, 200, 200, 429]


def test_signup_and_reset_codes_are_not_interchangeable(client, codes, resets):
    body = {"full_name": "Asha", "email": EMAIL, "password": "long-password-1"}
    client.post("/api/auth/register", json=body)
    forgot(client)
    assert resets == {}
    assert reset(client, codes[EMAIL]).status_code == 400
