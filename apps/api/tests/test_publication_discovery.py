"""/publications/discovery/* — the OpenAlex author-scan runs. All routes are
Lab-Head-only. The actual scan (`execute_discovery_run`) makes external HTTP
calls on a background thread, so it is stubbed to a no-op here."""

import uuid

import pytest


@pytest.mark.auth
def test_runs_list_requires_lab_head(client, member_client):
    assert client.get("/publications/discovery/runs").status_code == 401
    assert member_client.get("/publications/discovery/runs").status_code == 403


def test_runs_list_ok_for_lab_head(lab_head_client):
    response = lab_head_client.get("/publications/discovery/runs")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.auth
def test_schedule_requires_lab_head(client, member_client):
    assert client.get("/publications/discovery/schedule").status_code == 401
    assert member_client.get("/publications/discovery/schedule").status_code == 403


def test_schedule_ok_for_lab_head(lab_head_client):
    response = lab_head_client.get("/publications/discovery/schedule")
    assert response.status_code == 200
    assert "interval_months" in response.json()


@pytest.mark.auth
def test_trigger_run_requires_lab_head(client, member_client):
    assert client.post("/publications/discovery/run").status_code == 401
    assert member_client.post("/publications/discovery/run").status_code == 403


@pytest.mark.write
def test_trigger_run_accepts_for_lab_head(lab_head_client, monkeypatch):
    from app.routers import publication_discovery as pd

    monkeypatch.setattr(pd, "execute_discovery_run", lambda run_id: None)
    monkeypatch.setattr(pd, "reschedule_next_run", lambda: None)
    response = lab_head_client.post("/publications/discovery/run")
    # 202 when a fresh run row is created, 409 if the live DB already has one running
    assert response.status_code in (202, 409)


@pytest.mark.write
def test_delete_unknown_run_404(lab_head_client):
    assert lab_head_client.delete(f"/publications/discovery/runs/{uuid.uuid4()}").status_code == 404


@pytest.mark.auth
def test_delete_run_requires_lab_head(member_client):
    assert member_client.delete(f"/publications/discovery/runs/{uuid.uuid4()}").status_code == 403
