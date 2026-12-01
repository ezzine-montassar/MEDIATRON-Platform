"""/publications — hand-rolled CRUD (not the approval-workflow factory).
Both the Lab Head and a plain member may create, and both land confirmed
straight away — members manage their own publications with no Lab Head
review. Only the publication-discovery job's finds (initiated_role='system')
still go through the pending_add approval queue."""

import uuid

import pytest


def _payload(**extra):
    body = {"type": "journal", "title": f"Paper {uuid.uuid4().hex[:6]}"}
    body.update(extra)
    return body


@pytest.mark.smoke
def test_list_publications_is_public(client, factory):
    factory.publication()
    response = client.get("/publications")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_publications_count_is_public(client):
    response = client.get("/publications/count")
    assert response.status_code == 200
    body = response.json()
    assert {"confirmed", "pending", "total"} <= body.keys()


def test_get_publication_by_id_and_slug(client, factory):
    pub = factory.publication(slug=f"pub-{uuid.uuid4().hex[:6]}")
    assert client.get(f"/publications/{pub.id}").status_code == 200
    assert client.get(f"/publications/slug/{pub.slug}").status_code == 200


def test_get_publication_404_unknown(client):
    assert client.get(f"/publications/{uuid.uuid4()}").status_code == 404


# ---- create authority ------------------------------------------------- #
@pytest.mark.write
def test_lab_head_create_publication_confirmed(lab_head_client):
    response = lab_head_client.post("/publications", json=_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.write
def test_member_create_publication_is_confirmed(member_client):
    # Members no longer go through Lab Head review — their submission is
    # published straight away, same as the Lab Head's.
    response = member_client.post("/publications", json=_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.auth
def test_anonymous_cannot_create_publication(client):
    assert client.post("/publications", json=_payload()).status_code == 401


@pytest.mark.auth
def test_admin_cannot_create_publication(admin_client):
    assert admin_client.post("/publications", json=_payload()).status_code == 403


def test_create_publication_rejects_bad_type(lab_head_client):
    assert lab_head_client.post("/publications", json=_payload(type="thesis")).status_code == 400


# ---- update / delete / approve / reject ----------------------------- #
@pytest.mark.write
def test_lab_head_patch_publication(lab_head_client, factory):
    pub = factory.publication()
    response = lab_head_client.patch(f"/publications/{pub.id}", json={"title": "Revised title"})
    assert response.status_code == 200
    assert response.json()["title"] == "Revised title"


@pytest.mark.write
def test_lab_head_delete_publication(lab_head_client, factory):
    pub = factory.publication()
    assert lab_head_client.delete(f"/publications/{pub.id}").status_code in (200, 204)
    assert lab_head_client.get(f"/publications/{pub.id}").status_code == 404


@pytest.mark.write
def test_lab_head_approve_pending_publication(lab_head_client, factory):
    pub = factory.publication(status="pending_add")
    response = lab_head_client.post(f"/publications/{pub.id}/approve")
    assert response.status_code == 200
    assert response.json()["status"] == "confirmed"


@pytest.mark.auth
def test_pending_list_requires_lab_head(client, member_client):
    assert client.get("/publications/pending").status_code == 401
    assert member_client.get("/publications/pending").status_code == 403


@pytest.mark.auth
def test_reject_requires_lab_head(member_client, factory):
    pub = factory.publication(status="pending_add")
    assert member_client.post(f"/publications/{pub.id}/reject").status_code == 403


# ---- "mine" + attachments ------------------------------------------- #
def test_publications_mine_requires_session(client):
    assert client.get("/publications/mine").status_code == 401


def test_publications_mine_ok_for_member(member_client):
    response = member_client.get("/publications/mine")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


@pytest.mark.auth
def test_attachments_upload_forbidden_for_admin(admin_client):
    assert admin_client.post(
        "/publications/attachments", files={"file": ("p.pdf", b"%PDF-1.4", "application/pdf")}
    ).status_code == 403


@pytest.mark.write
def test_cover_image_upload_ok(lab_head_client):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    response = lab_head_client.post(
        "/publications/cover-image", files={"file": ("c.png", png, "image/png")}
    )
    assert response.status_code in (201, 400)
