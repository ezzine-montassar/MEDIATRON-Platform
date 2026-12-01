"""RAG (retrieval-augmented generation) core for the chatbot's semantic
search: builds the text/metadata to embed for each content type, keeps
`rag_chunks` in sync with the confirmed content, and answers similarity
queries against it.

Deliberately NOT wired into the write paths of members.py / publications.py
/ approval_workflow.py's build_approval_router — those already carry the
approval-workflow state machine (confirmed / pending_add / pending_update /
pending_delete) and this avoids touching that working code. Instead,
full_reindex() is idempotent and cheap enough at this project's scale
(~1,000 records) to just re-run wholesale — via scripts/build_rag_index.py
(manual/cron) or POST /rag/reindex (one click after editing content).
"""

import uuid
from dataclasses import dataclass

from sqlalchemy import bindparam, select, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Session
from pgvector.sqlalchemy import Vector

from . import embeddings
from .models import (
    Member,
    News,
    Project,
    Publication,
    RagChunk,
)
from .publication_summary import (
    author_names,
    recent_publication_titles,
    summary_text,
    venue_of,
)

SOURCE_TYPES = ("member", "publication", "project", "news")


def _join(*parts: str | None) -> str:
    cleaned = [p.strip().rstrip(".") for p in parts if p and p.strip()]
    return ". ".join(cleaned)


def _member_chunk(m: Member, db: Session) -> tuple[str, dict] | None:
    name = f"{m.first_name} {m.last_name}".strip()
    titles = recent_publication_titles(db, m.id, limit=5)
    content = _join(
        name,
        m.title,
        m.grade,
        m.specialty,
        m.institution,
        m.bio,
        f"Research interests: {', '.join(m.research_interests)}" if m.research_interests else None,
        f"Selected publications: {'; '.join(titles)}" if titles else None,
    )
    if not content:
        return None
    slug = m.slug or str(m.id)
    return content, {"title": name, "url": f"/members/{slug}"}


def _publication_chunk(p: Publication, db: Session) -> tuple[str, dict] | None:
    venue = venue_of(db, p)
    authors = author_names(db, p)
    # The real abstract when one exists, else a sentence synthesised from the
    # metadata — so every publication chunk carries descriptive text, not just
    # a title (the ~800 Scopus-imported rows have no abstract, no keywords).
    description, generated = summary_text(db, p, venue=venue, authors=authors)

    parts = [p.title]
    if authors:
        # Author names are otherwise absent from the chunk — without them
        # "publications of <member>" / "her papers" can't retrieve by author.
        parts.append(f"By {', '.join(authors)}")
    parts.append(description)
    if p.keywords:
        parts.append(f"Keywords: {', '.join(p.keywords)}")
    if venue and not generated:  # the generated sentence already names the venue
        parts.append(f"Published in {venue}")

    content = _join(*parts)
    if not content:
        return None
    slug = p.slug or str(p.id)
    metadata: dict = {"title": p.title, "url": f"/publications/{slug}"}
    if p.publication_date:
        metadata["year"] = p.publication_date.year
    if p.doi:
        metadata["doi"] = p.doi
    if authors:
        metadata["authors"] = authors
    if venue:
        metadata["venue"] = venue
    # Lets the chat orchestrator tell "summarise this paper" apart from
    # "there's no abstract, here's what the metadata says".
    metadata["abstract_available"] = not generated
    return content, metadata


def _project_chunk(pr: Project) -> tuple[str, dict] | None:
    content = _join(pr.title, pr.summary, pr.description)
    if not content:
        return None
    slug = pr.slug or str(pr.id)
    return content, {"title": pr.title, "url": f"/projects/{slug}"}


def _news_chunk(n: News) -> tuple[str, dict] | None:
    content = _join(n.title, n.category.replace("_", " "), n.excerpt, (n.content or "")[:2000] or None)
    if not content:
        return None
    slug = n.slug or str(n.id)
    return content, {"title": n.title, "url": f"/news/{slug}"}


# Explicit bindparam types so plain Python dicts/lists serialize correctly
# for the `metadata jsonb` / `embedding vector(768)` columns through raw SQL
# — same pgvector.sqlalchemy.Vector type the RagChunk model uses.
_UPSERT_SQL = text(
    """
    INSERT INTO rag_chunks (source_type, source_id, chunk_index, content, metadata, embedding)
    VALUES (:source_type, :source_id, 0, :content, :metadata, :embedding)
    ON CONFLICT (source_type, source_id, chunk_index)
    DO UPDATE SET
        content = EXCLUDED.content,
        metadata = EXCLUDED.metadata,
        embedding = EXCLUDED.embedding,
        updated_at = now()
    """
).bindparams(
    bindparam("metadata", type_=JSONB),
    bindparam("embedding", type_=Vector(768)),
)


def full_reindex(db: Session) -> dict[str, int]:
    """Rebuild rag_chunks from every confirmed row across all source types.
    Idempotent — safe to call repeatedly (e.g. from a cron job or an admin
    button). Also deletes chunks whose source row was deleted or is no
    longer confirmed."""
    items: list[dict] = []

    for m in db.query(Member).filter(Member.status == "confirmed").all():
        built = _member_chunk(m, db)
        if built:
            content, metadata = built
            items.append({"source_type": "member", "source_id": m.id, "content": content, "metadata": metadata})

    for p in db.query(Publication).filter(Publication.status == "confirmed").all():
        built = _publication_chunk(p, db)
        if built:
            content, metadata = built
            items.append({"source_type": "publication", "source_id": p.id, "content": content, "metadata": metadata})

    for pr in db.query(Project).filter(Project.status == "confirmed").all():
        built = _project_chunk(pr)
        if built:
            content, metadata = built
            items.append({"source_type": "project", "source_id": pr.id, "content": content, "metadata": metadata})

    for n in db.query(News).filter(News.status == "confirmed").all():
        built = _news_chunk(n)
        if built:
            content, metadata = built
            items.append({"source_type": "news", "source_id": n.id, "content": content, "metadata": metadata})

    if items:
        vectors = embeddings.embed_batch([it["content"] for it in items])
        upsert_params = [
            {
                "source_type": it["source_type"],
                "source_id": str(it["source_id"]),
                "content": it["content"],
                "metadata": it["metadata"],
                "embedding": vector,
            }
            for it, vector in zip(items, vectors)
        ]
        db.execute(_UPSERT_SQL, upsert_params)

    current_keys = {(it["source_type"], str(it["source_id"])) for it in items}
    existing = db.execute(text("SELECT id, source_type, source_id FROM rag_chunks")).all()
    stale_ids = [row.id for row in existing if (row.source_type, str(row.source_id)) not in current_keys]
    if stale_ids:
        db.execute(text("DELETE FROM rag_chunks WHERE id = ANY(:ids)"), {"ids": stale_ids})

    db.commit()

    counts = {source_type: 0 for source_type in SOURCE_TYPES}
    for it in items:
        counts[it["source_type"]] += 1
    counts["total"] = len(items)
    counts["deleted_stale"] = len(stale_ids)
    return counts


@dataclass
class SearchResult:
    source_type: str
    source_id: uuid.UUID
    content: str
    metadata: dict
    similarity: float


def search(db: Session, query: str, limit: int = 5) -> list[SearchResult]:
    """Embed `query` and return the `limit` most similar rag_chunks, ranked
    by cosine similarity (highest first), via the HNSW index."""
    query = query.strip()
    if not query:
        return []

    query_vector = embeddings.embed(query)
    distance = RagChunk.embedding.cosine_distance(query_vector)
    stmt = select(RagChunk, (1 - distance).label("similarity")).order_by(distance).limit(limit)
    rows = db.execute(stmt).all()
    return [
        SearchResult(
            source_type=chunk.source_type,
            source_id=chunk.source_id,
            content=chunk.content,
            metadata=chunk.metadata_,
            similarity=float(similarity),
        )
        for chunk, similarity in rows
    ]
