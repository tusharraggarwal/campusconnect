from app.models import Connection, User
from conftest import COMPLETE
from datetime import datetime, timedelta

from app.database import SessionLocal
from app.models import EmailVerification

EMAIL = "victim@iilm.edu"


def body(password="victim-password-1", name="Victim", **extra):
    return {"full_name": name, "email": EMAIL, "password": password, **extra}


def set_record(**values):
    with SessionLocal() as db:
        db.query(EmailVerification).update(values)
        db.commit()


def age_code():
    set_record(created_at=datetime.utcnow() - timedelta(seconds=61))


def wrong(code):
    return "000000" if code != "000000" else "111111"


def test_verify_never_logs_into_a_verified_account(client, signup):
    signup(EMAIL, "victim-password-1")
    response = client.post("/api/auth/verify", json=body(password="attacker-password", code="000000"))
    assert response.status_code == 400
    assert "access_token" not in response.json()


def test_earlier_registration_cannot_keep_its_password(client, codes):
    client.post("/api/auth/register", json=body("attacker-password", "Attacker"))
    age_code()
    client.post("/api/auth/register", json=body())
    verified = client.post("/api/auth/verify", json=body(code=codes[EMAIL]))
    assert verified.json()["user"]["full_name"] == "Victim"
    login = lambda pw: client.post("/api/auth/login", json={"email": EMAIL, "password": pw}).status_code
    assert login("attacker-password") == 401
    assert login("victim-password-1") == 200


def test_expired_code(client, codes):
    client.post("/api/auth/register", json=body())
    set_record(expires_at=datetime.utcnow() - timedelta(seconds=1))
    assert client.post("/api/auth/verify", json=body(code=codes[EMAIL])).status_code == 400


def test_code_attempt_limit(client, codes):
    client.post("/api/auth/register", json=body())
    for _ in range(5):
        assert client.post("/api/auth/verify", json=body(code=wrong(codes[EMAIL]))).status_code == 400
    assert client.post("/api/auth/verify", json=body(code=codes[EMAIL])).status_code == 429


def test_hourly_code_limit(client, codes):
    client.post("/api/auth/register", json=body())
    statuses = []
    for _ in range(5):
        age_code()
        statuses.append(client.post("/api/auth/resend-verification", params={"email": EMAIL}).status_code)
    assert statuses == [200, 200, 200, 200, 429]


def test_login_limit(client, signup):
    signup(EMAIL, "victim-password-1")
    attempt = {"email": EMAIL, "password": "wrong-password"}
    for _ in range(10):
        assert client.post("/api/auth/login", json=attempt).status_code == 401
    assert client.post("/api/auth/login", json=attempt).status_code == 429


def test_email_errors_are_not_exposed(client, monkeypatch):
    def fail(to, code):
        raise RuntimeError("secret provider detail")

    monkeypatch.setattr("app.auth_routes.send_verification_email", fail)
    response = client.post("/api/auth/register", json=body())
    assert response.status_code == 503
    assert "secret" not in response.text


def test_blank_name_and_other_domains_rejected(client):
    assert client.post("/api/auth/register", json=body(name="   ")).status_code == 422
    other = {**body(), "email": "a@example.com"}
    assert client.post("/api/auth/register", json=other).status_code == 400


def test_login_lasts_seven_days_unless_configured(monkeypatch):
    import jwt
    from app.auth import create_access_token

    def lifetime():
        payload = jwt.decode(create_access_token(1), options={"verify_signature": False})
        return payload["exp"] - payload["iat"]

    monkeypatch.delenv("ACCESS_TOKEN_MINUTES", raising=False)
    assert lifetime() == 7 * 24 * 60 * 60
    monkeypatch.setenv("ACCESS_TOKEN_MINUTES", "60")
    assert lifetime() == 60 * 60


def test_delete_account_removes_everything(client, signup):
    asha, ravi = signup("asha@iilm.edu"), signup("ravi@iilm.edu")
    client.post("/api/students", json={**COMPLETE, "name": "Asha"}, headers=asha)
    ravi_id = client.post("/api/students", json={**COMPLETE, "name": "Ravi"}, headers=ravi).json()["id"]
    client.post(f"/api/connections/{ravi_id}", headers=asha)

    def delete(password):
        return client.request("DELETE", "/api/auth/me", json={"password": password}, headers=asha)

    assert client.request("DELETE", "/api/auth/me", json={"password": "x"}).status_code == 401
    assert delete("wrong-password-1").status_code == 400
    assert delete("long-password-1").status_code == 204

    assert client.get("/api/auth/me", headers=asha).status_code == 401
    assert [s["name"] for s in client.get("/api/students", headers=ravi).json()] == ["Ravi"]
    assert client.get("/api/connections", headers=ravi).json() == {"incoming": [], "outgoing": [], "accepted": []}
    with SessionLocal() as db:
        assert [u.email for u in db.query(User)] == ["ravi@iilm.edu"]
        assert db.query(Connection).count() == 0
    signup("asha@iilm.edu")  # The address can be used again.
