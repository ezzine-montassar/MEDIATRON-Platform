"""Fills the last gaps in the route inventory: the approve/reject actions on
the resources whose CRUD is otherwise identical to members/news, the
``/pending`` list for news, and the SSRF-guarded ``*-from-url`` /
``link-preview`` fetch routes (exercised at their authorization boundary
only — the real fetch reaches out to the public internet)."""

import uuid

import pytest


# --------------------------------------------------------------------------- #
# approve / reject on opportunities, partners, projects
# --------------------------------------------------------------------------- #
@pytest.mark.write
@pytest.mark.parametrize("resource", ["opportunity", "partner", "project"])
def test_lab_head_approves_pending_add(lab_head_client, factory, resource):
    row = getattr(factory, resource)(status="pending_add")
    prefix = {"opportunity": "opportunities", "partner": "partners", "project": "projects"}[resource]
    response = lab_head_client.post(f"/{prefix}/{row.id}/approve")
    assert response.status_code == 200
    assert response.json()["status"] == "confirmed"


@pytest.mark.write
@pytest.mark.parametrize("resource", ["opportunity", "partner", "project"])
def test_lab_head_rejects_pending_add(lab_head_client, factory, resource):
    row = getattr(factory, resource)(status="pending_add")
    prefix = {"opportunity": "opportunities", "partner": "partners", "project": "projects"}[resource]
    response = lab_head_client.post(f"/{prefix}/{row.id}/reject")
    assert response.status_code == 200
    assert lab_head_client.get(f"/{prefix}/{row.id}").status_code == 404


@pytest.mark.auth
@pytest.mark.parametrize("prefix", ["opportunities", "partners", "projects"])
def test_approve_reject_requires_lab_head(member_client, prefix):
    fake_id = uuid.uuid4()
    assert member_client.post(f"/{prefix}/{fake_id}/approve").status_code == 403
    assert member_client.post(f"/{prefix}/{fake_id}/reject").status_code == 403


# --------------------------------------------------------------------------- #
# GET /news/pending
# --------------------------------------------------------------------------- #
def test_news_pending_list(lab_head_client, member_client, client, factory):
    factory.news(status="pending_add")
    assert client.get("/news/pending").status_code == 401
    assert member_client.get("/news/pending").status_code == 403
    ok = lab_head_client.get("/news/pending")
    assert ok.status_code == 200 and isinstance(ok.json(), list)


# --------------------------------------------------------------------------- #
# *-from-url / link-preview — authorization boundary only
# --------------------------------------------------------------------------- #
@pytest.mark.auth
@pytest.mark.parametrize(
    "method,path",
    [
        ("post", "/news/image-from-url"),
        ("post", "/news/link-preview"),
        ("post", "/projects/image-from-url"),
        ("post", "/publications/cover-image-from-url"),
    ],
)
def test_url_fetch_routes_reject_anonymous(client, method, path):
    assert getattr(client, method)(path, json={"url": "https://example.com/x.png"}).status_code == 401


@pytest.mark.auth
def test_news_url_fetch_routes_reject_plain_member(member_client):
    for path in ("/news/image-from-url", "/news/link-preview"):
        assert member_client.post(path, json={"url": "https://example.com/x.png"}).status_code == 403


@pytest.mark.auth
def test_project_and_publication_url_fetch_reject_wrong_role(member_client, admin_client):
    # projects/image-from-url is lab_head-only
    assert member_client.post("/projects/image-from-url", json={"url": "https://example.com/x.png"}).status_code == 403
    # publications/cover-image-from-url is lab_head + member -> the admin is the odd one out
    assert admin_client.post(
        "/publications/cover-image-from-url", json={"url": "https://example.com/x.png"}
    ).status_code == 403
