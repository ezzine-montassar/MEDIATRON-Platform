import uuid
from typing import Literal

from pydantic import BaseModel


class RagSearchResultOut(BaseModel):
    source_type: str
    source_id: uuid.UUID
    content: str
    metadata: dict
    similarity: float


class RagReindexOut(BaseModel):
    member: int
    publication: int
    project: int
    news: int
    total: int
    deleted_stale: int


# --- Chat query log (POST /rag/query-log) ---------------------------------- #
class ChatRetrievedItem(BaseModel):
    source_type: str
    title: str | None = None
    url: str | None = None
    similarity: float


class ChatResultLink(BaseModel):
    label: str
    href: str


class ChatQueryLogIn(BaseModel):
    """Structured trace of one /api/assistant call, posted best-effort by the
    Next.js orchestrator. Unauthenticated — same trust boundary as
    /rag/search; app/chat_log.py re-caps every list/string on the way in."""

    session_id: uuid.UUID | None = None
    question: str
    lang: str | None = None
    route_taken: Literal[
        "rag",
        "describe_entity",
        "author_publications",
        "topic_publications",
        "topic_listing",
        "static_fallback",
        "empty_query",
    ]
    answered_by: Literal["llm", "structured", "static"]
    fallback_reason: Literal["low_similarity", "no_results", "ollama_error", "search_error"] | None = None
    top_similarity: float | None = None
    results_count: int = 0
    retrieved: list[ChatRetrievedItem] = []
    result_links: list[ChatResultLink] = []
    answer_chars: int = 0
    total_ms: int | None = None
    retrieval_ms: int | None = None
    generation_ms: int | None = None
    error: str | None = None


class ChatQueryLogOut(BaseModel):
    logged: bool
