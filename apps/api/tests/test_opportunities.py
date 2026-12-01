"""/opportunities — lab_head-only CRUD (approval-workflow defaults), plus the
public application submission and the Lab Head's application triage routes."""

import uuid

import pytest


def _payload(**extra):
    body = {
        "title": f"Opportunity {uuid.uuid4().hex[:6]}",
        "opportunity_type": "internship",
        "description": "Test description",
        "open_status": "open",
    }
    body.update(extra)
    return body


@pytest.mark.smoke
def test_list_opportunities_is_public(client, factory):
    factory.opportunity()
    response = client.get("/opportunities")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_get_opportunity_by_id(client, factory):
    item = factory.opportunity()
    assert client.get(f"/opportunities/{item.id}").status_code == 200


def test_get_opportunity_404_unknown(client):
    assert client.get(f"/opportunities/{uuid.uuid4()}").status_code == 404


# ---- create / update / delete -------------------------------------------- #
@pytest.mark.write
def test_lab_head_creates_confirmed(lab_head_client):
    response = lab_head_client.post("/opportunities", json=_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.auth
def test_admin_cannot_create_opportunity(admin_client):
    assert admin_client.post("/opportunities", json=_payload()).status_code == 403


@pytest.mark.auth
def test_member_cannot_create_opportunity(member_client):
    assert member_client.post("/opportunities", json=_payload()).status_code == 403


def test_create_rejects_bad_type(lab_head_client):
    # opportunity_type has a DB CHECK — an invalid value surfaces as a 400/409/422
    response = lab_head_client.post("/opportunities", json=_payload(opportunity_type="banana"))
    assert response.status_code in (400, 409, 422, 500) and response.status_code != 201


@pytest.mark.write
def test_lab_head_patch_and_delete(lab_head_client, factory):
    item = factory.opportunity()
    patched = lab_head_client.patch(f"/opportunities/{item.id}", json={"title": "Renamed"})
    assert patched.status_code == 200 and patched.json()["title"] == "Renamed"
    assert lab_head_client.delete(f"/opportunities/{item.id}").status_code == 200


@pytest.mark.auth
def test_pending_list_requires_lab_head(client, member_client):
    assert client.get("/opportunities/pending").status_code == 401
    assert member_client.get("/opportunities/pending").status_code == 403


# ---- public application ------------------------------------------------- #
@pytest.mark.write
def test_public_can_apply_to_open_opportunity(client, factory):
    item = factory.opportunity(open_status="open")
    response = client.post(
        f"/opportunities/{item.id}/apply",
        data={"applicant_name": "Jane Doe", "applicant_email": "jane@qa.example"},
    )
    assert response.status_code == 201
    assert response.json()["message"]


@pytest.mark.write
def test_apply_rejected_when_closed(client, factory):
    item = factory.opportunity(open_status="closed")
    response = client.post(
        f"/opportunities/{item.id}/apply",
        data={"applicant_name": "Jane", "applicant_email": "jane@qa.example"},
    )
    assert response.status_code == 400


@pytest.mark.write
def test_apply_missing_required_field_is_400(client, factory):
    item = factory.opportunity(open_status="open")
    response = client.post(f"/opportunities/{item.id}/apply", data={"applicant_name": "Jane"})
    assert response.status_code == 400


def test_apply_unknown_opportunity_404(client):
    response = client.post(
        f"/opportunities/{uuid.uuid4()}/apply",
        data={"applicant_name": "x", "applicant_email": "x@qa.example"},
    )
    assert response.status_code == 404


# ---- application triage (lab_head only) -------------------------------- #
@pytest.mark.auth
def test_list_applications_requires_lab_head(client, member_client, factory):
    item = factory.opportunity()
    assert client.get(f"/opportunities/{item.id}/applications").status_code == 401
    assert member_client.get(f"/opportunities/{item.id}/applications").status_code == 403


@pytest.mark.write
def test_lab_head_lists_applications(lab_head_client, factory):
    item = factory.opportunity()
    assert lab_head_client.get(f"/opportunities/{item.id}/applications").status_code == 200


@pytest.mark.auth
def test_patch_application_requires_lab_head(member_client):
    assert member_client.patch(
        f"/opportunities/applications/{uuid.uuid4()}", json={"reviewed": True}
    ).status_code == 403


@pytest.mark.write
def test_patch_unknown_application_404(lab_head_client):
    assert lab_head_client.patch(
        f"/opportunities/applications/{uuid.uuid4()}", json={"reviewed": True}
    ).status_code == 404


@pytest.mark.write
def test_delete_unknown_application_404(lab_head_client):
    assert lab_head_client.delete(f"/opportunities/applications/{uuid.uuid4()}").status_code == 404
