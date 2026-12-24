from conftest import COMPLETE


def person(client, signup, email, name):
    headers = signup(email, name=name)
    created = client.post("/api/students", json={**COMPLETE, "name": name}, headers=headers)
    return headers, created.json()["id"]


def test_only_listed_accounts_are_admins(client, signup, monkeypatch):
    headers = signup("asha@iilm.edu", name="Asha")
    monkeypatch.delenv("ADMIN_EMAILS", raising=False)
    assert client.get("/api/admin", headers=headers).status_code == 404
    monkeypatch.setenv("ADMIN_EMAILS", "boss@iilm.edu")
    assert client.get("/api/auth/me", headers=headers).json()["is_admin"] is False
    assert client.get("/api/admin", headers=headers).status_code == 404
    assert client.post("/api/admin/users/1/suspend", headers=headers).status_code == 404
    assert client.delete("/api/admin/reports/1", headers=headers).status_code == 404
    assert client.get("/api/admin").status_code == 401


def test_review_suspend_restore_and_dismiss(client, signup, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", " Boss@iilm.edu ,other@iilm.edu")
    boss, _ = person(client, signup, "boss@iilm.edu", "Boss")
    asha, _ = person(client, signup, "asha@iilm.edu", "Asha")
    ravi, ravi_id = person(client, signup, "ravi@iilm.edu", "Ravi")
    client.post(f"/api/reports/{ravi_id}", json={"reason": "spam", "details": "ads", "block": False}, headers=asha)

    assert client.get("/api/auth/me", headers=boss).json()["is_admin"] is True
    data = client.get("/api/admin", headers=boss).json()
    assert data["stats"] == {"accounts": 3, "profiles": 3, "connections": 0, "waiting": 0}
    [report] = data["reports"]
    assert report["reported"]["email"] == "ravi@iilm.edu" and report["reporter"]["name"] == "Asha"
    ids = {u["email"]: u["id"] for u in data["users"]}

    assert client.post(f"/api/admin/users/{ids['boss@iilm.edu']}/suspend", headers=boss).status_code == 400
    assert client.post(f"/api/admin/users/{ids['ravi@iilm.edu']}/suspend", headers=boss).status_code == 204
    assert client.get("/api/students", headers=ravi).status_code == 401
    assert "Ravi" not in [s["name"] for s in client.get("/api/students", headers=asha).json()]
    assert client.post(f"/api/admin/users/{ids['ravi@iilm.edu']}/restore", headers=boss).status_code == 204
    assert client.get("/api/students", headers=ravi).status_code == 200

    assert client.delete(f"/api/admin/reports/{report['id']}", headers=boss).status_code == 204
    assert client.get("/api/admin", headers=boss).json()["reports"] == []
