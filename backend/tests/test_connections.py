import pytest

from app.database import SessionLocal
from app.models import Student
from conftest import COMPLETE


@pytest.fixture
def people(client, signup):
    def _person(email, name):
        headers = signup(email, name=name)
        created = client.post("/api/students", json={**COMPLETE, "name": name}, headers=headers)
        assert created.status_code == 201
        return headers, created.json()["id"]

    return _person("asha@iilm.edu", "Asha"), _person("ravi@iilm.edu", "Ravi")


def listing(client, headers):
    return client.get("/api/connections", headers=headers).json()


def names(client, headers):
    return {k: [e["student"]["name"] for e in v] for k, v in listing(client, headers).items()}


def test_email_is_shared_only_after_accepting(client, people):
    (asha, asha_id), (ravi, ravi_id) = people
    assert client.post(f"/api/connections/{ravi_id}", headers=asha).status_code == 204
    assert names(client, ravi)["incoming"] == ["Asha"]
    assert "@" not in str(listing(client, ravi)) + str(listing(client, asha))
    # The sender cannot accept their own request.
    assert client.post(f"/api/connections/{ravi_id}/accept", headers=asha).status_code == 404
    assert client.post(f"/api/connections/{asha_id}/accept", headers=ravi).status_code == 204
    assert listing(client, asha)["accepted"][0]["email"] == "ravi@iilm.edu"
    assert listing(client, ravi)["accepted"][0]["email"] == "asha@iilm.edu"
    assert client.delete(f"/api/connections/{asha_id}", headers=ravi).status_code == 204
    assert listing(client, asha)["accepted"] == []


def test_decline_is_private_and_cancel_does_not_reset_it(client, people):
    (asha, asha_id), (ravi, ravi_id) = people
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    assert client.post(f"/api/connections/{asha_id}/decline", headers=ravi).status_code == 204
    assert names(client, asha)["outgoing"] == ["Ravi"]
    client.delete(f"/api/connections/{ravi_id}", headers=asha)
    assert names(client, asha)["outgoing"] == []
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    assert names(client, ravi)["incoming"] == []


def test_third_person_cannot_act_and_requests_both_ways_connect(client, people, signup):
    (asha, asha_id), (ravi, ravi_id) = people
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    other = signup("other@iilm.edu")
    assert client.post(f"/api/connections/{asha_id}/accept", headers=other).status_code == 404
    assert listing(client, other) == {"incoming": [], "outgoing": [], "accepted": []}
    client.post(f"/api/connections/{asha_id}", headers=ravi)
    assert names(client, asha)["accepted"] == ["Ravi"]


def test_who_can_be_asked(client, people, signup):
    (asha, asha_id), (_, ravi_id) = people
    with SessionLocal() as db:
        sample = Student(name="Sample")
        db.add(sample)
        db.commit()
        sample_id = sample.id
    assert client.get("/api/connections").status_code == 401
    assert client.post(f"/api/connections/{asha_id}", headers=asha).status_code == 400
    assert client.post(f"/api/connections/{sample_id}", headers=asha).status_code == 400
    assert client.post("/api/connections/999", headers=asha).status_code == 404
    assert client.post(f"/api/connections/{ravi_id}", headers=signup("no@iilm.edu")).status_code == 400


def test_deleting_a_profile_removes_its_connections(client, people):
    (asha, _), (ravi, ravi_id) = people
    client.post(f"/api/connections/{ravi_id}", headers=asha)
    assert client.delete("/api/students/me", headers=asha).status_code == 204
    client.post("/api/students", json={**COMPLETE, "name": "Asha"}, headers=asha)
    assert names(client, ravi)["incoming"] == []
