from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .. import chat_log, rag
from ..deps import get_db, require_role
from ..models import User
from ..schemas_rag import (
    ChatQueryLogIn,
    ChatQueryLogOut,
    RagReindexOut,
    RagSearchResultOut,
)

router = APIRouter(prefix="/rag", tags=["rag"])


@router.get("/search", response_model=list[RagSearchResultOut])
def search(
    q: str,
    limit: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db),
) -> list[rag.SearchResult]:
    return rag.search(db, q, limit=limit)


@router.post("/reindex", response_model=RagReindexOut)
def reindex(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> dict:
    return rag.full_reindex(db)


@router.post("/query-log", response_model=ChatQueryLogOut)
def query_log(payload: ChatQueryLogIn, db: Session = Depends(get_db)) -> dict:
    """Best-effort telemetry from the chat orchestrator (see
    apps/web/app/api/assistant/route.ts). Anonymous, unauthenticated — same
    trust boundary as /rag/search. The caller ignores the response body."""
    chat_log.record_query(db, payload.model_dump())
    return {"logged": True}


@router.get("/query-log")
def query_log_report(
    days: int = Query(default=30, ge=1, le=365),
    limit: int = Query(default=50, ge=1, le=500),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("lab_head")),
) -> dict:
    """Aggregate view of the chat query log for threshold tuning and the
    future 'chatbot insights' panel."""
    return chat_log.build_report(db, days=days, recent_limit=limit)
