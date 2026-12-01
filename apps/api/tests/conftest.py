"""Shared fixtures for the MEDIATRON API route tests.

DATABASE ISOLATION
    Every test runs inside a single outer transaction on the *live* dev
    database that is rolled back on teardown (see `db_session`). Nothing a
    test writes is ever committed — the curated dev data is untouched even
    when a test fails mid-way. This is the "join an external transaction"
    recipe from the SQLAlchemy docs, using 2.0's
    ``join_transaction_mode="create_savepoint"`` so the many ``db.commit()``
    calls inside the routers turn into savepoint releases instead of real
    commits.

SIDE EFFECTS
    - Outbound email  -> `app.email._send` is stubbed (the single SMTP
      transport path); `sent_emails` collects every message.
    - Object storage  -> `app.storage.upload_bytes` / `presigned_get_url` /
      `delete_object` are stubbed (no MinIO round-trip).
    - Rate limiters   -> the in-process sliding windows on /contact and
      /newsletter are cleared before each test.

ROUTE COVERAGE
    `RecordingClient` resolves every request to the FastAPI route template it
    hit; `pytest_sessionfinish` diffs the set of exercised (method, template)
    pairs against `app.openapi()` and writes
    ``Documentation/results/data/backend_route_coverage.json``.
"""

from __future__ import annotations

import json
import os
import uuid
from datetime import date
from pathlib import Path

import pytest
from sqlalchemy.orm import Session
from starlette.routing import Match

from app import email as email_module
from app import storage as storage_module
from app.db import engine
from app.deps import get_db
from app.main import app
from app.models import (
    Member,
    News,
    Opportunity,
    PartnerInstitution,
    Project,
    Publication,
    User,
)
from app.routers import contact as contact_router
from app.routers import newsletter as newsletter_router
from app.security import create_session_token, hash_password

# `.example` is an RFC 2606 reserved TLD (never routable) and, unlike
# `.local` / `.test`, it passes `email-validator`, so it is safe to feed
# through the routers' `EmailStr` fields.
TEST_DOMAIN = "qa.example"


def fake_email(prefix: str = "user") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}@{TEST_DOMAIN}"


# --------------------------------------------------------------------------- #
# route-coverage recording
# --------------------------------------------------------------------------- #
_ROUTE_HITS: list[dict] = []


def _resolve_template(method: str, path: str) -> str | None:
    """Map a concrete request path (``/members/3f2a...``) back to the route
    template that served it (``/members/{item_id}``) by replaying Starlette's
    own matcher. Returns None if nothing matched (e.g. a 404 on an unknown
    path)."""
    scope = {"type": "http", "method": method.upper(), "path": path, "headers": []}
    for route in app.router.routes:
        try:
            match, _ = route.matches(scope)
        except Exception:  # noqa: BLE001 - a non-HTTP route in the table
            continue
        if match == Match.FULL:
            return getattr(route, "path", None)
    return None


try:  # httpx-backed TestClient (FastAPI >= 0.87)
    from fastapi.testclient import TestClient
    from httpx import URL
except Exception as exc:  # pragma: no cover - import guard
    raise RuntimeError("fastapi.testclient / httpx is required for the API tests") from exc


class RecordingClient(TestClient):
    """A TestClient that notes which route template each call resolved to, so
    the suite can report exactly which of the ~100 documented routes were
    actually exercised."""

    def request(self, method, url, *args, **kwargs):  # type: ignore[override]
        response = super().request(method, url, *args, **kwargs)
        try:
            path = url.path if isinstance(url, URL) else URL(str(url)).path
        except Exception:  # noqa: BLE001
            path = str(url)
        template = _resolve_template(method, path)
        _ROUTE_HITS.append(
            {
                "method": method.upper(),
                "template": template or path,
                "matched": template is not None,
                "status": response.status_code,
            }
        )
        return response


# --------------------------------------------------------------------------- #
# database isolation
# --------------------------------------------------------------------------- #
@pytest.fixture()
def db_session():
    """A Session bound to a connection with an open outer transaction that is
    rolled back on teardown — so the whole test is invisible to the real
    database once it finishes."""
    connection = engine.connect()
    outer = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        if outer.is_active:
            outer.rollback()
        connection.close()


# --------------------------------------------------------------------------- #
# side-effect stubs
# --------------------------------------------------------------------------- #
@pytest.fixture()
def sent_emails(monkeypatch) -> list:
    """Collects every outbound EmailMessage instead of talking to SMTP."""
    outbox: list = []
    monkeypatch.setattr(email_module, "_send", lambda message: outbox.append(message))
    return outbox


@pytest.fixture(autouse=True)
def _stub_storage(monkeypatch):
    monkeypatch.setattr(storage_module, "upload_bytes", lambda *a, **k: None)
    monkeypatch.setattr(
        storage_module,
        "presigned_get_url",
        lambda object_key, **k: f"https://minio.test/{object_key}",
    )
    monkeypatch.setattr(storage_module, "delete_object", lambda *a, **k: None)


@pytest.fixture(autouse=True)
def _reset_rate_limiters():
    contact_router._contact_limiter._hits.clear()
    newsletter_router._subscribe_limiter._hits.clear()
    yield
    contact_router._contact_limiter._hits.clear()
    newsletter_router._subscribe_limiter._hits.clear()


# --------------------------------------------------------------------------- #
# HTTP client
# --------------------------------------------------------------------------- #
@pytest.fixture(autouse=True)
def _db_override(db_session):
    """Point the app's `get_db` dependency at the rolled-back session for the
    duration of the test, whatever client(s) it builds."""

    def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    try:
        yield
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.fixture()
def client(sent_emails) -> "RecordingClient":
    """A fresh, unauthenticated client with its own cookie jar."""
    return RecordingClient(app, raise_server_exceptions=True)


@pytest.fixture()
def auth_as(sent_emails):
    """Return a factory that builds a *separate* client already carrying the
    signed session cookie for a given User — so an authenticated client and
    the anonymous `client` never share cookie state inside one test."""

    def _login(user: User) -> "RecordingClient":
        c = RecordingClient(app, raise_server_exceptions=True)
        c.cookies.set("session_token", create_session_token(str(user.id), user.role))
        return c

    return _login


# --------------------------------------------------------------------------- #
# user / member fixtures
# --------------------------------------------------------------------------- #
def _mk_user(db, role: str) -> User:
    user = User(
        id=uuid.uuid4(),
        email=fake_email(role),
        password_hash=hash_password("test-password-123"),
        role=role,
    )
    db.add(user)
    db.flush()
    return user


def _mk_member(db, user: User | None, **overrides) -> Member:
    data = dict(
        id=uuid.uuid4(),
        user_id=user.id if user else None,
        first_name="Test",
        last_name=f"Member-{uuid.uuid4().hex[:6]}",
        email=fake_email("member"),
        category="phd_student",
        status="confirmed",
    )
    data.update(overrides)
    member = Member(**data)
    db.add(member)
    db.flush()
    return member


@pytest.fixture()
def admin_user(db_session) -> User:
    return _mk_user(db_session, "admin")


@pytest.fixture()
def lab_head_user(db_session) -> User:
    user = _mk_user(db_session, "lab_head")
    _mk_member(db_session, user, category="professor", first_name="Lab", last_name="Head")
    return user


@pytest.fixture()
def member_user(db_session) -> User:
    user = _mk_user(db_session, "member")
    _mk_member(db_session, user, category="phd_student")
    return user


@pytest.fixture()
def admin_client(auth_as, admin_user) -> RecordingClient:
    return auth_as(admin_user)


@pytest.fixture()
def lab_head_client(auth_as, lab_head_user) -> RecordingClient:
    return auth_as(lab_head_user)


@pytest.fixture()
def member_client(auth_as, member_user) -> RecordingClient:
    return auth_as(member_user)


# --------------------------------------------------------------------------- #
# content factories
# --------------------------------------------------------------------------- #
class _Factory:
    """Inserts confirmed rows straight into the rolled-back session, so read
    routes have something to return without going through the write routes."""

    def __init__(self, db: Session):
        self.db = db

    def member(self, **overrides) -> Member:
        return _mk_member(self.db, None, **overrides)

    def news(self, **overrides) -> News:
        data = dict(
            id=uuid.uuid4(),
            title=f"Test news {uuid.uuid4().hex[:6]}",
            category="general",
            news_date=date(2026, 1, 15),
            status="confirmed",
        )
        data.update(overrides)
        row = News(**data)
        self.db.add(row)
        self.db.flush()
        return row

    def opportunity(self, **overrides) -> Opportunity:
        data = dict(
            id=uuid.uuid4(),
            title=f"Test opportunity {uuid.uuid4().hex[:6]}",
            opportunity_type="internship",
            description="A test opportunity.",
            open_status="open",
            application_form=[
                {"id": "applicant_name", "label": "Full name", "type": "text", "required": True, "fixed": True},
                {"id": "applicant_email", "label": "Email", "type": "email", "required": True, "fixed": True},
            ],
            status="confirmed",
        )
        data.update(overrides)
        row = Opportunity(**data)
        self.db.add(row)
        self.db.flush()
        return row

    def project(self, **overrides) -> Project:
        data = dict(
            id=uuid.uuid4(),
            title=f"Test project {uuid.uuid4().hex[:6]}",
            project_status="ongoing",
            status="confirmed",
        )
        data.update(overrides)
        row = Project(**data)
        self.db.add(row)
        self.db.flush()
        return row

    def partner(self, **overrides) -> PartnerInstitution:
        data = dict(
            id=uuid.uuid4(),
            name=f"Test partner {uuid.uuid4().hex[:6]}",
            status="confirmed",
        )
        data.update(overrides)
        row = PartnerInstitution(**data)
        self.db.add(row)
        self.db.flush()
        return row

    def publication(self, **overrides) -> Publication:
        data = dict(
            id=uuid.uuid4(),
            type="journal",
            title=f"Test publication {uuid.uuid4().hex[:6]}",
            publication_date=date(2025, 6, 1),
            status="confirmed",
        )
        data.update(overrides)
        row = Publication(**data)
        self.db.add(row)
        self.db.flush()
        return row


@pytest.fixture()
def factory(db_session) -> _Factory:
    return _Factory(db_session)


# --------------------------------------------------------------------------- #
# route-coverage report
# --------------------------------------------------------------------------- #
def _results_data_dir() -> Path:
    override = os.environ.get("MEDIATRON_RESULTS_DIR")
    if override:
        return Path(override)
    # apps/api/tests/conftest.py -> parents[4] == "New Web Site"
    return Path(__file__).resolve().parents[4] / "Documentation" / "results" / "data"


def pytest_sessionfinish(session, exitstatus):  # noqa: ARG001
    """Emit the route-coverage artifact consumed by the backend test report."""
    try:
        spec = app.openapi()
    except Exception:  # noqa: BLE001 - never fail the run over the report
        return

    documented: set[tuple[str, str]] = set()
    for path, methods in spec.get("paths", {}).items():
        for method in methods:
            if method.upper() in {"HEAD", "OPTIONS"}:
                continue
            documented.add((method.upper(), path))

    exercised = {(h["method"], h["template"]) for h in _ROUTE_HITS if h["matched"]}
    covered = sorted(f"{m} {p}" for m, p in documented & exercised)
    missing = sorted(f"{m} {p}" for m, p in documented - exercised)

    # status codes actually observed per documented route
    observed: dict[str, list[int]] = {}
    for hit in _ROUTE_HITS:
        if not hit["matched"]:
            continue
        key = f"{hit['method']} {hit['template']}"
        observed.setdefault(key, [])
        if hit["status"] not in observed[key]:
            observed[key].append(hit["status"])

    payload = {
        "documented_routes": len(documented),
        "covered_routes": len(covered),
        "coverage_pct": round(100 * len(covered) / len(documented), 1) if documented else 0.0,
        "total_requests": len(_ROUTE_HITS),
        "covered": covered,
        "missing": missing,
        "status_codes_by_route": {k: sorted(v) for k, v in sorted(observed.items())},
    }

    out_dir = _results_data_dir()
    try:
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "backend_route_coverage.json").write_text(
            json.dumps(payload, indent=2), encoding="utf-8"
        )
    except OSError:
        pass
