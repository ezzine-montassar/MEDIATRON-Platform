"""Chat query log — capture, prune, and report for the assistant widget.

The Next.js orchestrator (apps/web/app/api/assistant/route.ts) POSTs a
structured trace of every visitor question to /rag/query-log; this module is
the thin logic behind that endpoint, the nightly prune job wired in
main.py, and the two scripts (scripts/chat_log_report.py,
scripts/prune_chat_log.py).

WHY LOG AT ALL
    rag_similarity_threshold — and every later retrieval change (hybrid
    search, a reranker, a new embedding model) — should be judged against
    real traffic, not just the offline golden set. And "the questions that
    fell back to a canned reply" is the single most useful list for deciding
    what to improve next.

ANONYMOUS BY DESIGN
    No IP, no user agent, no user id. `session_id` is an ephemeral
    per-widget-mount UUID from the browser, only good for grouping the turns
    of one conversation. Rows are pruned to
    settings.chat_query_retention_days.
"""
from __future__ import annotations

import statistics
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .models import ChatQuery

# Defensive caps — the payload is built by our own orchestrator, but the
# endpoint is unauthenticated (same trust boundary as /rag/search), so never
# trust the sizes coming in.
_MAX_QUESTION_CHARS = 2000
_MAX_RETRIEVED_ITEMS = 10
_MAX_RESULT_LINKS = 25


def record_query(db: Session, payload: dict) -> ChatQuery:
    """Insert one log row from a validated POST /rag/query-log payload."""
    row = ChatQuery(
        session_id=payload.get("session_id"),
        question=(payload.get("question") or "")[:_MAX_QUESTION_CHARS],
        lang=payload.get("lang"),
        route_taken=payload["route_taken"],
        answered_by=payload["answered_by"],
        fallback_reason=payload.get("fallback_reason"),
        top_similarity=payload.get("top_similarity"),
        results_count=payload.get("results_count") or 0,
        retrieved=(payload.get("retrieved") or [])[:_MAX_RETRIEVED_ITEMS],
        result_links=(payload.get("result_links") or [])[:_MAX_RESULT_LINKS],
        answer_chars=payload.get("answer_chars") or 0,
        total_ms=payload.get("total_ms"),
        retrieval_ms=payload.get("retrieval_ms"),
        generation_ms=payload.get("generation_ms"),
        error=payload.get("error"),
    )
    db.add(row)
    db.commit()
    return row


def prune_old(db: Session, retention_days: int) -> int:
    """Delete rows older than `retention_days`. Returns how many were removed."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)
    result = db.execute(delete(ChatQuery).where(ChatQuery.created_at < cutoff))
    db.commit()
    return result.rowcount or 0


def _pct(values: list[float], p: int) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, round(p / 100 * (len(ordered) - 1)))]


def build_report(db: Session, days: int = 30, recent_limit: int = 50) -> dict:
    """Aggregate view over the last `days` — used by GET /rag/query-log
    (Lab Head) and scripts/chat_log_report.py."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    rows = (
        db.execute(
            select(ChatQuery).where(ChatQuery.created_at >= since).order_by(ChatQuery.created_at.desc())
        )
        .scalars()
        .all()
    )

    total = len(rows)
    by_route: dict[str, int] = {}
    for r in rows:
        by_route[r.route_taken] = by_route.get(r.route_taken, 0) + 1

    rag_sims = [r.top_similarity for r in rows if r.route_taken == "rag" and r.top_similarity is not None]
    # top_similarity was measured but the answer still fell back — the rows
    # most worth looking at when deciding whether the threshold is too high.
    near_miss = sorted(
        (r for r in rows if r.route_taken == "static_fallback" and r.top_similarity is not None),
        key=lambda r: r.top_similarity,
        reverse=True,
    )
    fell_back = [r for r in rows if r.route_taken == "static_fallback"]
    llm_answered = [r for r in rows if r.answered_by == "llm"]
    totals_ms = [r.total_ms for r in rows if r.total_ms is not None]

    return {
        "window_days": days,
        "total": total,
        "by_route": by_route,
        "fallback_rate": round(len(fell_back) / total, 3) if total else None,
        # LLM-answered = the semantic RAG path plus the "describe / summarise
        # <entity>" path (both call Ollama); excludes structured + static.
        "llm_answer_rate": round(len(llm_answered) / total, 3) if total else None,
        "rag_top_similarity": {
            "median": round(statistics.median(rag_sims), 3) if rag_sims else None,
            "p10": round(_pct(rag_sims, 10), 3) if rag_sims else None,
            "min": round(min(rag_sims), 3) if rag_sims else None,
        },
        "latency_ms": {"p50": _pct(totals_ms, 50), "p95": _pct(totals_ms, 95)},
        "near_miss_fallbacks": [
            {
                "created_at": r.created_at.isoformat(),
                "question": r.question,
                "lang": r.lang,
                "top_similarity": r.top_similarity,
            }
            for r in near_miss[:recent_limit]
        ],
        "recent": [
            {
                "created_at": r.created_at.isoformat(),
                "question": r.question,
                "lang": r.lang,
                "route_taken": r.route_taken,
                "answered_by": r.answered_by,
                "fallback_reason": r.fallback_reason,
                "top_similarity": r.top_similarity,
                "results_count": r.results_count,
                "total_ms": r.total_ms,
            }
            for r in rows[:recent_limit]
        ],
    }
