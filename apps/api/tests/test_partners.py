"""/partners — lab_head-only approval-workflow CRUD + logo upload."""

import uuid

import pytest


def _payload(**extra):
    body = {"name": f"Partner {uuid.uuid4().hex[:6]}"}
    body.update(extra)
    return body


@pytest.mark.smoke
def test_list_partners_is_public(client, factory):
    factory.partner()
    response = client.get("/partners")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_get_partner_by_id(client, factory):
    partner = factory.partner()
    assert client.get(f"/partners/{partner.id}").status_code == 200


def test_get_partner_404_unknown(client):
    assert client.get(f"/partners/{uuid.uuid4()}").status_code == 404


@pytest.mark.write
def test_lab_head_creates_confirmed_partner(lab_head_client):
    response = lab_head_client.post("/partners", json=_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.auth
def test_admin_cannot_create_partner(admin_client):
    assert admin_client.post("/partners", json=_payload()).status_code == 403


@pytest.mark.auth
def test_member_cannot_create_partner(member_client):
    assert member_client.post("/partners", json=_payload()).status_code == 403


@pytest.mark.write
def test_lab_head_patch_and_delete_partner(lab_head_client, factory):
    partner = factory.partner()
    patched = lab_head_client.patch(f"/partners/{partner.id}", json={"name": "Renamed Partner"})
    assert patched.status_code == 200 and patched.json()["name"] == "Renamed Partner"
    assert lab_head_client.delete(f"/partners/{partner.id}").status_code == 200


@pytest.mark.auth
def test_partners_pending_requires_lab_head(client, member_client):
    assert client.get("/partners/pending").status_code == 401
    assert member_client.get("/partners/pending").status_code == 403


@pytest.mark.write
def test_partner_logo_upload_rejects_pdf(lab_head_client):
    response = lab_head_client.post("/partners/logo", files={"file": ("l.pdf", b"%PDF", "application/pdf")})
    assert response.status_code == 400


@pytest.mark.write
def test_partner_logo_upload_ok(lab_head_client):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    response = lab_head_client.post("/partners/logo", files={"file": ("l.png", png, "image/png")})
    assert response.status_code == 201
    assert "logo_media_id" in response.json()


@pytest.mark.auth
def test_partner_logo_upload_forbidden_for_member(member_client):
    png = b"\x89PNG\r\n\x1a\n"
    assert member_client.post("/partners/logo", files={"file": ("l.png", png, "image/png")}).status_code == 403
