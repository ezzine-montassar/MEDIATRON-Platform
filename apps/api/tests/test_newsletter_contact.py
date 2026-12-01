"""Public, unauthenticated POST endpoints: /newsletter/* and /contact, plus
the Lab-Head-only /contact/messages triage list."""

import uuid

import pytest

from tests.conftest import fake_email


# --------------------------------------------------------------------------- #
# newsletter
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_subscribe_creates_row_and_sends_welcome(client, sent_emails):
    response = client.post("/newsletter/subscribe", json={"email": fake_email("sub")})
    assert response.status_code == 200
    assert response.json()["status"] == "subscribed"
    assert len(sent_emails) == 1


@pytest.mark.write
def test_subscribe_is_idempotent(client, sent_emails):
    email = fake_email("sub")
    first = client.post("/newsletter/subscribe", json={"email": email})
    second = client.post("/newsletter/subscribe", json={"email": email})
    assert first.json()["status"] == "subscribed"
    assert second.json()["status"] == "already_subscribed"


@pytest.mark.write
def test_subscribe_honeypot_is_silently_accepted(client, sent_emails):
    response = client.post("/newsletter/subscribe", json={"email": fake_email("bot"), "website": "http://spam"})
    assert response.status_code == 200
    assert response.json()["status"] == "already_subscribed"
    assert sent_emails == []


def test_subscribe_rejects_bad_email(client):
    assert client.post("/newsletter/subscribe", json={"email": "not-an-email"}).status_code == 422


@pytest.mark.write
def test_unsubscribe_unknown_token_still_200(client):
    response = client.post("/newsletter/unsubscribe", json={"token": "does-not-exist"})
    assert response.status_code == 200


def test_unsubscribe_rejects_empty_token(client):
    assert client.post("/newsletter/unsubscribe", json={"token": "   "}).status_code == 422


# --------------------------------------------------------------------------- #
# contact
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_contact_submit_persists_and_notifies(client, sent_emails):
    response = client.post(
        "/contact",
        json={"name": "Visitor", "email": "visitor@qa.example", "subject": "Hi", "message": "Hello there"},
    )
    assert response.status_code == 200
    assert response.json()["message"]
    # notification to the inbox + acknowledgement to the visitor
    assert len(sent_emails) == 2


@pytest.mark.write
def test_contact_honeypot_is_silently_accepted(client, sent_emails):
    response = client.post(
        "/contact",
        json={"name": "Bot", "email": "bot@qa.example", "message": "spam", "website": "http://x"},
    )
    assert response.status_code == 200
    assert sent_emails == []


def test_contact_validation_error(client):
    assert client.post("/contact", json={"name": "", "email": "x@qa.example", "message": ""}).status_code == 422


@pytest.mark.write
def test_contact_rate_limited_after_five(client):
    codes = [
        client.post("/contact", json={"name": "V", "email": "v@qa.example", "message": "m"}).status_code
        for _ in range(7)
    ]
    assert 429 in codes


@pytest.mark.auth
def test_contact_messages_list_requires_lab_head(client, member_client):
    assert client.get("/contact/messages").status_code == 401
    assert member_client.get("/contact/messages").status_code == 403


def test_contact_messages_list_ok_for_lab_head(lab_head_client):
    assert lab_head_client.get("/contact/messages").status_code == 200
