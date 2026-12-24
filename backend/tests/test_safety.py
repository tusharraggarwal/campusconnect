import pytest

from app import safety
from app.database import SessionLocal
from app.models import User
from conftest import COMPLETE


@pytest.fixture
def people(client, signup):
    def _person(email, name):
        headers = signup(email, name=name)
        created = client.post("/api/students", json={**COMPLETE, "name": name}, headers=headers)
        assert created.status_code == 201
        return headers, created.json()["id"]

    return _person("asha@iilm.edu", "Asha"), _person("ravi@iilm.edu", "Ravi")


def seen(client, headers, own_id):
    everyone = [s["name"] for s in client.get("/api/students", headers=headers).json()]
    matches = [m["student"]["name"] for m in client.get(f"/api/recommendations/{own_id}", headers=headers).json()]
    return set(everyone), set(matches)


def test_block_hides_both_ways_and_ends_the_connection(client, people):
    (asha, asha_id), (ravi, ravi_id) = people
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    client.post(f"/api/connections/{asha_id}/accept", headers=ravi)
    assert client.post(f"/api/blocks/{ravi_id}", headers=asha).status_code == 204
    assert client.post(f"/api/blocks/{ravi_id}", headers=asha).status_code == 204
    assert seen(client, asha, asha_id) == ({"Asha"}, set())
    assert seen(client, ravi, ravi_id) == ({"Ravi"}, set())
    assert client.get(f"/api/students/{asha_id}", headers=ravi).status_code == 404
    assert client.post(f"/api/connections/{asha_id}", headers=ravi).status_code == 404
    assert client.get("/api/connections", headers=ravi).json()["accepted"] == []
    [block] = client.get("/api/blocks", headers=asha).json()
    assert block["name"] == "Ravi"
    # Only the person who blocked can undo it.
    client.delete(f"/api/blocks/{block['id']}", headers=ravi)
    assert seen(client, ravi, ravi_id)[0] == {"Ravi"}
    client.delete(f"/api/blocks/{block['id']}", headers=asha)
    assert seen(client, ravi, ravi_id)[0] == {"Asha", "Ravi"}


def test_block_and_unblock_does_not_reset_a_decline(client, people):
    (asha, asha_id), (ravi, ravi_id) = people
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    client.post(f"/api/connections/{asha_id}/decline", headers=ravi)
    client.post(f"/api/blocks/{ravi_id}", headers=asha)
    [block] = client.get("/api/blocks", headers=asha).json()
    client.delete(f"/api/blocks/{block['id']}", headers=asha)
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    assert client.get("/api/connections", headers=ravi).json()["incoming"] == []


def test_report_is_emailed_and_can_block(client, people, monkeypatch):
    (asha, asha_id), (_, ravi_id) = people
    mail = []
    monkeypatch.setattr(safety, "send_email", lambda *args: mail.append(args))
    monkeypatch.setenv("REPORT_EMAIL", "moderator@iilm.edu")
    body = {"reason": "spam", "details": "Keeps advertising", "block": False}
    assert client.post(f"/api/reports/{ravi_id}", json=body, headers=asha).status_code == 204
    [(recipient, _, text)] = mail
    assert recipient == "moderator@iilm.edu" and "ravi@iilm.edu" in text and "Keeps advertising" in text
    assert client.get("/api/blocks", headers=asha).json() == []
    assert client.post(f"/api/reports/{ravi_id}", json={"reason": "fake"}, headers=asha).status_code == 204
    assert len(client.get("/api/blocks", headers=asha).json()) == 1


def test_bad_reports_are_rejected(client, people):
    (asha, asha_id), (_, ravi_id) = people
    assert client.post(f"/api/reports/{ravi_id}", json={"reason": "spam"}).status_code == 401
    assert client.post(f"/api/reports/{asha_id}", json={"reason": "spam"}, headers=asha).status_code == 400
    assert client.post(f"/api/reports/{ravi_id}", json={"reason": "nope"}, headers=asha).status_code == 422
    assert client.post(f"/api/blocks/{asha_id}", headers=asha).status_code == 400


def test_suspended_account_is_locked_out_and_hidden(client, people, monkeypatch):
    (asha, asha_id), (ravi, _) = people
    with SessionLocal() as db:
        db.query(User).filter(User.email == "ravi@iilm.edu").update({"is_suspended": True})
        db.commit()
    assert client.get("/api/students", headers=ravi).status_code == 401
    assert seen(client, asha, asha_id)[0] == {"Asha"}
    login = {"email": "ravi@iilm.edu", "password": "long-password-1"}
    assert client.post("/api/auth/login", json=login).status_code == 403
