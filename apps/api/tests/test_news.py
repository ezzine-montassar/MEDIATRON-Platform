"""/news — the one approval-workflow resource where the Administrator is a
*proposer*: the Lab Head publishes directly (confirmed), the Admin can only
submit changes for review (pending_*), and a plain member is locked out.
"""

import uuid
from datetime import date

import pytest


def _news_payload(**extra):
    body = {"title": f"News {uuid.uuid4().hex[:6]}", "category": "general", "news_date": "2026-03-01"}
    body.update(extra)
    return body


# --------------------------------------------------------------------------- #
# public reads
# --------------------------------------------------------------------------- #
@pytest.mark.smoke
def test_list_news_is_public(client, factory):
    factory.news()
    response = client.get("/news")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_get_news_by_id(client, factory):
    item = factory.news()
    assert client.get(f"/news/{item.id}").status_code == 200


def test_get_news_by_slug_id_fallback(client, factory):
    item = factory.news()
    response = client.get(f"/news/slug/{item.id}")
    assert response.status_code == 200


def test_pending_delete_news_stays_public(client, factory):
    # public_statuses for news includes 'pending_delete'
    item = factory.news(status="pending_delete")
    assert client.get(f"/news/{item.id}").status_code == 200


def test_get_news_404_unknown(client):
    assert client.get(f"/news/{uuid.uuid4()}").status_code == 404


# --------------------------------------------------------------------------- #
# create — writer (lab_head) vs proposer (admin) vs member
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_lab_head_create_news_confirmed(lab_head_client):
    response = lab_head_client.post("/news", json=_news_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.write
def test_admin_create_news_pending_add(admin_client, lab_head_user, sent_emails):
    # lab_head_user fixture ensures there is a Lab Head to notify
    response = admin_client.post("/news", json=_news_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "pending_add"


@pytest.mark.auth
def test_member_cannot_create_news(member_client):
    assert member_client.post("/news", json=_news_payload()).status_code == 403


@pytest.mark.auth
def test_anonymous_cannot_create_news(client):
    assert client.post("/news", json=_news_payload()).status_code == 401


def test_create_news_rejects_unknown_category(lab_head_client):
    assert lab_head_client.post("/news", json=_news_payload(category="not_a_category")).status_code == 422


# --------------------------------------------------------------------------- #
# update / delete / approve / reject
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_lab_head_patch_news_direct(lab_head_client, factory):
    item = factory.news()
    response = lab_head_client.patch(f"/news/{item.id}", json={"title": "Updated"})
    assert response.status_code == 200
    assert response.json()["title"] == "Updated"


@pytest.mark.write
def test_admin_patch_news_parks_pending_update(admin_client, factory, lab_head_user, sent_emails):
    item = factory.news()
    response = admin_client.patch(f"/news/{item.id}", json={"title": "Proposed"})
    assert response.status_code == 200
    assert response.json()["status"] == "pending_update"


@pytest.mark.write
def test_admin_delete_confirmed_news_requests_removal(admin_client, factory, lab_head_user, sent_emails):
    item = factory.news()
    response = admin_client.delete(f"/news/{item.id}")
    assert response.status_code == 200
    assert response.json()["status"] == "pending_delete"


@pytest.mark.write
def test_lab_head_approve_pending_delete_removes_row(lab_head_client, factory):
    item = factory.news(status="pending_delete")
    assert lab_head_client.post(f"/news/{item.id}/approve").status_code == 200
    assert lab_head_client.get(f"/news/{item.id}").status_code == 404


@pytest.mark.auth
def test_reject_requires_lab_head(admin_client, factory):
    item = factory.news(status="pending_add")
    assert admin_client.post(f"/news/{item.id}/reject").status_code == 403


# --------------------------------------------------------------------------- #
# media sub-routes
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_news_image_upload_ok(lab_head_client):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    response = lab_head_client.post("/news/image", files={"file": ("cover.png", png, "image/png")})
    assert response.status_code == 201
    assert "image_media_id" in response.json()


@pytest.mark.write
def test_news_image_upload_rejects_pdf(lab_head_client):
    response = lab_head_client.post("/news/image", files={"file": ("cover.pdf", b"%PDF-1.4", "application/pdf")})
    assert response.status_code == 400


@pytest.mark.auth
def test_news_image_upload_forbidden_for_member(member_client):
    png = b"\x89PNG\r\n\x1a\n"
    assert member_client.post("/news/image", files={"file": ("c.png", png, "image/png")}).status_code == 403


@pytest.mark.write
def test_news_attachment_upload_and_delete(lab_head_client, factory):
    item = factory.news()
    up = lab_head_client.post(
        f"/news/{item.id}/attachments",
        files={"file": ("flyer.pdf", b"%PDF-1.4 test", "application/pdf")},
        data={"label": "Flyer"},
    )
    assert up.status_code == 201
    attachment_id = up.json()["id"]
    assert lab_head_client.delete(f"/news/attachments/{attachment_id}").status_code == 204


@pytest.mark.auth
def test_news_attachment_delete_forbidden_for_member(member_client):
    assert member_client.delete(f"/news/attachments/{uuid.uuid4()}").status_code == 403
