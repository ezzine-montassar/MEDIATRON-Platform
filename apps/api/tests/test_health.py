"""GET /health — the liveness probe, and a smoke test that the whole test
harness (DB connection, rollback fixture, TestClient) is wired up."""

import pytest


@pytest.mark.smoke
def test_health_ok(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert isinstance(body["tables"], int) and body["tables"] > 0


@pytest.mark.smoke
def test_openapi_schema_serves(client):
    response = client.get("/openapi.json")
    assert response.status_code == 200
    assert response.json()["info"]["title"] == "MEDIATRON API"
