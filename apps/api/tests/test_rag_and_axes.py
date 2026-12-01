"""/rag/* (chatbot retrieval + telemetry) and /research-axes.

`POST /rag/reindex` is stubbed — a real reindex re-embeds every row in the
database (minutes of CPU). We only check the route and its guard.
"""

import uuid

import pytest


# --------------------------------------------------------------------------- #
# research axes
# --------------------------------------------------------------------------- #
@pytest.mark.smoke
def test_research_axes_public_list(client):
    response = client.get("/research-axes")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


# --------------------------------------------------------------------------- #
# RAG search (real retrieval against the live pgvector index)
# --------------------------------------------------------------------------- #
@pytest.mark.slow
def test_rag_search_returns_scored_results(client):
    response = client.get("/rag/search", params={"q": "network slicing", "limit": 3})
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body, list)
    for row in body:
        assert {"source_type", "content", "similarity"} <= row.keys()


def test_rag_search_rejects_out_of_range_limit(client):
    assert client.get("/rag/search", params={"q": "x", "limit": 999}).status_code == 422


# --------------------------------------------------------------------------- #
# RAG telemetry log (anonymous, best-effort)
# --------------------------------------------------------------------------- #
@pytest.mark.write
def test_query_log_accepts_anonymous_trace(client):
    payload = {
        "question": "who works on 5G?",
        "route_taken": "rag",
        "answered_by": "llm",
        "results_count": 2,
    }
    response = client.post("/rag/query-log", json=payload)
    assert response.status_code == 200
    assert response.json()["logged"] is True


def test_query_log_report_requires_lab_head(client, member_client):
    assert client.get("/rag/query-log").status_code == 401
    assert member_client.get("/rag/query-log").status_code == 403


def test_query_log_report_ok_for_lab_head(lab_head_client):
    assert lab_head_client.get("/rag/query-log", params={"days": 7}).status_code == 200


# --------------------------------------------------------------------------- #
# RAG reindex (guard only — real work is stubbed)
# --------------------------------------------------------------------------- #
@pytest.mark.auth
def test_reindex_requires_lab_head(client, member_client):
    assert client.post("/rag/reindex").status_code == 401
    assert member_client.post("/rag/reindex").status_code == 403


@pytest.mark.write
def test_reindex_ok_for_lab_head_stubbed(lab_head_client, monkeypatch):
    from app import rag as rag_module

    monkeypatch.setattr(
        rag_module,
        "full_reindex",
        lambda db: {"member": 0, "publication": 0, "project": 0, "news": 0, "total": 0, "deleted_stale": 0},
    )
    response = lab_head_client.post("/rag/reindex")
    assert response.status_code == 200
    assert response.json()["total"] == 0
