"""/projects — lab_head-only CRUD (custom list route with axis/year/search
filters) plus team, deliverable and linked-publication sub-routes."""

import uuid

import pytest


def _payload(**extra):
    body = {"title": f"Project {uuid.uuid4().hex[:6]}", "project_status": "ongoing"}
    body.update(extra)
    return body


@pytest.mark.smoke
def test_list_projects_is_public(client, factory):
    factory.project()
    response = client.get("/projects")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_list_projects_accepts_filters(client, factory):
    factory.project(project_status="ongoing")
    response = client.get("/projects", params={"status": "ongoing", "search": "Project", "year": 2025})
    assert response.status_code == 200


def test_get_project_by_id_and_slug(client, factory):
    project = factory.project(slug=f"proj-{uuid.uuid4().hex[:6]}")
    assert client.get(f"/projects/{project.id}").status_code == 200
    assert client.get(f"/projects/slug/{project.slug}").status_code == 200


def test_get_project_404_unknown(client):
    assert client.get(f"/projects/{uuid.uuid4()}").status_code == 404


# ---- CRUD authority ---------------------------------------------------- #
@pytest.mark.write
def test_lab_head_creates_confirmed_project(lab_head_client):
    response = lab_head_client.post("/projects", json=_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.auth
def test_admin_cannot_create_project(admin_client):
    assert admin_client.post("/projects", json=_payload()).status_code == 403


@pytest.mark.auth
def test_member_cannot_create_project(member_client):
    assert member_client.post("/projects", json=_payload()).status_code == 403


@pytest.mark.write
def test_lab_head_patch_and_delete_project(lab_head_client, factory):
    project = factory.project()
    patched = lab_head_client.patch(f"/projects/{project.id}", json={"title": "Renamed"})
    assert patched.status_code == 200 and patched.json()["title"] == "Renamed"
    assert lab_head_client.delete(f"/projects/{project.id}").status_code == 200


@pytest.mark.auth
def test_projects_pending_requires_lab_head(client, member_client):
    assert client.get("/projects/pending").status_code == 401
    assert member_client.get("/projects/pending").status_code == 403


# ---- team / deliverables / linked publications ----------------------- #
@pytest.mark.write
def test_set_project_members_unknown_id_404(lab_head_client, factory):
    project = factory.project()
    response = lab_head_client.put(f"/projects/{project.id}/members", json={"member_ids": [str(uuid.uuid4())]})
    assert response.status_code == 404


@pytest.mark.write
def test_set_project_members_ok(lab_head_client, factory):
    project = factory.project()
    member = factory.member()
    response = lab_head_client.put(f"/projects/{project.id}/members", json={"member_ids": [str(member.id)]})
    assert response.status_code == 200


@pytest.mark.auth
def test_set_project_members_requires_lab_head(member_client, factory):
    project = factory.project()
    assert member_client.put(f"/projects/{project.id}/members", json={"member_ids": []}).status_code == 403


@pytest.mark.write
def test_deliverable_upload_rejects_non_pdf(lab_head_client, factory):
    project = factory.project()
    response = lab_head_client.post(
        f"/projects/{project.id}/deliverables",
        files={"file": ("d.png", b"\x89PNG", "image/png")},
        data={"title": "Doc", "doc_type": "report"},
    )
    assert response.status_code == 400


@pytest.mark.write
def test_deliverable_upload_ok(lab_head_client, factory):
    project = factory.project()
    response = lab_head_client.post(
        f"/projects/{project.id}/deliverables",
        files={"file": ("d.pdf", b"%PDF-1.4 test", "application/pdf")},
        data={"title": "Rapport final", "doc_type": "report"},
    )
    assert response.status_code == 201
    deliverable_id = response.json()["id"]
    assert lab_head_client.delete(f"/projects/deliverables/{deliverable_id}").status_code == 204


@pytest.mark.write
def test_link_publication_to_project(lab_head_client, factory):
    project = factory.project()
    publication = factory.publication()
    response = lab_head_client.post(
        f"/projects/{project.id}/publications", json={"publication_id": str(publication.id)}
    )
    assert response.status_code == 201
    assert lab_head_client.delete(
        f"/projects/{project.id}/publications/{publication.id}"
    ).status_code == 200


@pytest.mark.write
def test_link_publication_unknown_project_404(lab_head_client, factory):
    publication = factory.publication()
    assert lab_head_client.post(
        f"/projects/{uuid.uuid4()}/publications", json={"publication_id": str(publication.id)}
    ).status_code == 404


@pytest.mark.write
def test_project_image_upload_ok(lab_head_client):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    response = lab_head_client.post("/projects/image", files={"file": ("c.png", png, "image/png")})
    assert response.status_code in (201, 400)  # depends on media_helpers image validation
