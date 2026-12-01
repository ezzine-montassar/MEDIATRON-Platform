"""/members — the approval-workflow CRUD plus the member-specific routes
(self profile, photo upload, role / account-status / axes management).

Authority model (see app/routers/members.py): members are a *lab_head-only*
resource — the factory is built with the default ``writer_roles=("lab_head",)``
and no ``proposer_roles``, so the Administrator cannot even propose member
changes (unlike /news). Role, axes and account-status routes narrow further.
"""

import uuid

import pytest

from tests.conftest import fake_email


def _member_payload(**extra):
    body = {"first_name": "Created", "last_name": "ByTest", "email": fake_email("created")}
    body.update(extra)
    return body


# --------------------------------------------------------------------------- #
# public reads
# --------------------------------------------------------------------------- #
@pytest.mark.smoke
def test_list_members_is_public(client, factory):
    factory.member(first_name="Visible", last_name="One")
    response = client.get("/members")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_get_member_by_id(client, factory):
    member = factory.member()
    response = client.get(f"/members/{member.id}")
    assert response.status_code == 200
    assert response.json()["id"] == str(member.id)


def test_get_member_404_for_unknown_id(client):
    assert client.get(f"/members/{uuid.uuid4()}").status_code == 404


def test_pending_member_is_hidden_from_public_detail(client, factory):
    member = factory.member(status="pending_add")
    assert client.get(f"/members/{member.id}").status_code == 404


def test_get_member_by_slug_falls_back_to_id(client, factory):
    member = factory.member()
    response = client.get(f"/members/slug/{member.id}")
    assert response.status_code == 200
    assert response.json()["id"] == str(member.id)


# --------------------------------------------------------------------------- #
# authorization guards
# --------------------------------------------------------------------------- #
@pytest.mark.auth
def test_pending_list_rejects_anonymous(client):
    assert client.get("/members/pending").status_code == 401


@pytest.mark.auth
def test_pending_list_rejects_plain_member(member_client):
    assert member_client.get("/members/pending").status_code == 403


@pytest.mark.auth
def test_pending_list_ok_for_lab_head(lab_head_client):
    assert lab_head_client.get("/members/pending").status_code == 200


@pytest.mark.auth
def test_pending_list_forbidden_for_admin(admin_client):
    # members are lab_head-only — the admin is not even a proposer here
    assert admin_client.get("/members/pending").status_code == 403


@pytest.mark.auth
def test_account_status_list_rejects_anonymous(client):
    assert client.get("/members/account-status").status_code == 401


@pytest.mark.auth
def test_account_status_list_rejects_plain_member(member_client):
    assert member_client.get("/members/account-status").status_code == 403


@pytest.mark.auth
def test_account_status_list_ok_for_lab_head(lab_head_client):
    assert lab_head_client.get("/members/account-status").status_code == 200


# --------------------------------------------------------------------------- #
# "me" routes
# --------------------------------------------------------------------------- #
def test_members_me_returns_own_profile(member_client):
    response = member_client.get("/members/me")
    assert response.status_code == 200
    assert response.json()["email"].endswith("@qa.example")


def test_members_me_401_without_session(client):
    assert client.get("/members/me").status_code == 401


def test_members_me_404_when_no_member_profile(admin_client):
    assert admin_client.get("/members/me").status_code == 404


@pytest.mark.write
def test_members_me_self_update_publishes_instantly(member_client):
    response = member_client.patch("/members/me", json={"bio": "Updated bio", "title": "PhD candidate"})
    assert response.status_code == 200
    body = response.json()
    assert body["bio"] == "Updated bio"
    assert body["status"] == "confirmed"


@pytest.mark.write
def test_upload_member_photo_rejects_bad_extension(member_client):
    files = {"file": ("cv.txt", b"not an image", "text/plain")}
    assert member_client.post("/members/photo", files=files).status_code == 400


@pytest.mark.write
def test_upload_member_photo_ok(member_client):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 64
    files = {"file": ("avatar.png", png, "image/png")}
    response = member_client.post("/members/photo", files=files)
    assert response.status_code == 201
    assert "photo_media_id" in response.json()


# --------------------------------------------------------------------------- #
# create (POST /members) — lab_head only
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_lab_head_create_member_is_confirmed(lab_head_client):
    response = lab_head_client.post("/members", json=_member_payload())
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.auth
def test_admin_cannot_create_member(admin_client):
    assert admin_client.post("/members", json=_member_payload()).status_code == 403


@pytest.mark.auth
def test_member_cannot_create_member(member_client):
    assert member_client.post("/members", json=_member_payload()).status_code == 403


@pytest.mark.auth
def test_anonymous_cannot_create_member(client):
    assert client.post("/members", json=_member_payload()).status_code == 401


@pytest.mark.write
def test_create_member_duplicate_email_conflicts(lab_head_client, factory):
    existing = factory.member()
    response = lab_head_client.post("/members", json=_member_payload(email=existing.email))
    assert response.status_code == 409


def test_create_member_validation_error(lab_head_client):
    assert lab_head_client.post("/members", json={"first_name": "NoLastName"}).status_code == 422


# --------------------------------------------------------------------------- #
# update / delete / approve / reject
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_lab_head_patch_member_direct(lab_head_client, factory):
    member = factory.member()
    response = lab_head_client.patch(f"/members/{member.id}", json={"title": "Directeur"})
    assert response.status_code == 200
    assert response.json()["title"] == "Directeur"


@pytest.mark.auth
def test_admin_cannot_patch_member(admin_client, factory):
    member = factory.member()
    assert admin_client.patch(f"/members/{member.id}", json={"title": "x"}).status_code == 403


@pytest.mark.write
def test_lab_head_delete_member(lab_head_client, factory):
    member = factory.member()
    assert lab_head_client.delete(f"/members/{member.id}").status_code == 200
    assert lab_head_client.get(f"/members/{member.id}").status_code == 404


@pytest.mark.write
def test_approve_pending_member(lab_head_client, factory):
    member = factory.member(status="pending_add")
    response = lab_head_client.post(f"/members/{member.id}/approve")
    assert response.status_code == 200
    assert response.json()["status"] == "confirmed"


@pytest.mark.write
def test_reject_pending_member(lab_head_client, factory):
    member = factory.member(status="pending_add")
    assert lab_head_client.post(f"/members/{member.id}/reject").status_code == 200
    assert lab_head_client.get(f"/members/{member.id}").status_code == 404


@pytest.mark.auth
def test_approve_requires_lab_head(admin_client, factory):
    member = factory.member(status="pending_add")
    assert admin_client.post(f"/members/{member.id}/approve").status_code == 403


# --------------------------------------------------------------------------- #
# role / axes / account-status / create-account
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_update_role_rejects_admin_value(admin_client, db_session, factory):
    from app.models import User
    from app.security import hash_password

    user = User(id=uuid.uuid4(), email=fake_email("roletarget"),
                password_hash=hash_password("x"), role="member")
    db_session.add(user)
    db_session.flush()
    member = factory.member(user_id=user.id, category="professor")
    response = admin_client.patch(f"/members/{member.id}/role", json={"role": "admin"})
    assert response.status_code == 400


@pytest.mark.auth
def test_update_role_requires_admin(lab_head_client, factory):
    member = factory.member(category="professor")
    assert lab_head_client.patch(f"/members/{member.id}/role", json={"role": "member"}).status_code == 403


@pytest.mark.write
def test_set_axes_unknown_id_404(lab_head_client, factory):
    member = factory.member()
    response = lab_head_client.put(f"/members/{member.id}/axes", json={"axis_ids": [str(uuid.uuid4())]})
    assert response.status_code == 404


@pytest.mark.auth
def test_create_account_requires_lab_head(admin_client, factory):
    member = factory.member()
    response = admin_client.post(
        f"/members/{member.id}/create-account", json={"password": "secret123", "role": "member"}
    )
    assert response.status_code == 403


@pytest.mark.auth
def test_set_account_status_requires_lab_head(admin_client, factory):
    member = factory.member()
    assert admin_client.patch(
        f"/members/{member.id}/account-status", json={"is_active": False}
    ).status_code == 403
