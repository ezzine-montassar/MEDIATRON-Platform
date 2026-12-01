"""/auth — self-registration (emailed link) and login (password + email OTP).

The email transport is stubbed by the `sent_emails` fixture; the OTP code is
pinned so the verify step is deterministic.
"""

import uuid
from datetime import datetime, timedelta, timezone

import pytest

from tests.conftest import fake_email


# --------------------------------------------------------------------------- #
# registration
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_register_start_unknown_email_is_404(client):
    response = client.post("/auth/register/start", json={"email": fake_email("ghost")})
    assert response.status_code == 404


@pytest.mark.write
def test_register_start_sends_link_for_known_member(client, factory, sent_emails):
    member = factory.member()  # a member row with no user account yet
    response = client.post("/auth/register/start", json={"email": member.email})
    assert response.status_code == 200
    assert response.json()["status"] == "verification_sent"
    assert len(sent_emails) == 1


@pytest.mark.write
def test_register_start_reports_existing_account(client, factory, db_session):
    from app.models import User
    from app.security import hash_password

    user = User(id=uuid.uuid4(), email=fake_email("has-acct"), password_hash=hash_password("x"), role="member")
    db_session.add(user)
    db_session.flush()
    member = factory.member(user_id=user.id, email=user.email)
    response = client.post("/auth/register/start", json={"email": member.email})
    assert response.status_code == 200
    assert response.json()["status"] == "account_exists"


@pytest.mark.write
def test_register_complete_rejects_bad_token(client):
    response = client.post("/auth/register/complete", json={"token": "not-a-real-token", "password": "secret123"})
    assert response.status_code == 400


@pytest.mark.write
def test_register_complete_creates_account(client, factory, db_session):
    from app.models import EmailVerificationToken
    from app.security import hash_verification_token

    member = factory.member()
    raw_token = "integration-token-" + uuid.uuid4().hex
    db_session.add(
        EmailVerificationToken(
            member_id=member.id,
            token_hash=hash_verification_token(raw_token),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
    )
    db_session.flush()

    response = client.post("/auth/register/complete", json={"token": raw_token, "password": "secret123"})
    assert response.status_code == 200
    body = response.json()
    assert body["email"] == member.email
    assert body["role"] == "member"


# --------------------------------------------------------------------------- #
# login (password -> OTP -> session)
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_login_start_wrong_password_is_401(client, db_session):
    from app.models import User
    from app.security import hash_password

    user = User(id=uuid.uuid4(), email=fake_email("login"), password_hash=hash_password("right-pw"), role="member")
    db_session.add(user)
    db_session.flush()
    response = client.post("/auth/login/start", json={"email": user.email, "password": "wrong-pw"})
    assert response.status_code == 401


@pytest.mark.write
def test_full_login_flow_issues_session_cookie(client, db_session, monkeypatch, sent_emails):
    from app.models import User
    from app.routers import auth as auth_router
    from app.security import hash_password

    monkeypatch.setattr(auth_router, "generate_otp_code", lambda: "123456")
    user = User(id=uuid.uuid4(), email=fake_email("login"), password_hash=hash_password("right-pw"), role="member")
    db_session.add(user)
    db_session.flush()

    start = client.post("/auth/login/start", json={"email": user.email, "password": "right-pw"})
    assert start.status_code == 200
    assert len(sent_emails) == 1

    verify = client.post("/auth/login/verify", json={"email": user.email, "code": "123456"})
    assert verify.status_code == 200
    assert "session_token" in verify.cookies or "session_token" in client.cookies

    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == user.email


@pytest.mark.write
def test_login_verify_rejects_wrong_code(client, db_session, monkeypatch):
    from app.models import User
    from app.routers import auth as auth_router
    from app.security import hash_password

    monkeypatch.setattr(auth_router, "generate_otp_code", lambda: "123456")
    user = User(id=uuid.uuid4(), email=fake_email("login"), password_hash=hash_password("right-pw"), role="member")
    db_session.add(user)
    db_session.flush()
    client.post("/auth/login/start", json={"email": user.email, "password": "right-pw"})
    bad = client.post("/auth/login/verify", json={"email": user.email, "code": "000000"})
    assert bad.status_code == 400


@pytest.mark.auth
def test_me_requires_session(client):
    assert client.get("/auth/me").status_code == 401


def test_logout_clears_cookie(client):
    response = client.post("/auth/logout")
    assert response.status_code == 200
