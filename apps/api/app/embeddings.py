"""Local, free text embeddings for the RAG chatbot (see app/rag.py).

Uses a self-hosted sentence-transformers model — no API key, no per-call
cost, ever. Model choice matches what infra/db/schema.sql documents for the
`rag_chunks.embedding vector(768)` column:
paraphrase-multilingual-mpnet-base-v2 — 768 dimensions, and multilingual
since the site's content mixes English and French (member bios especially).

The model is loaded once per process (first call pays the load cost, ~a few
seconds; every call after is instant) and reused for every embed() call.
"""

from functools import lru_cache

MODEL_NAME = "paraphrase-multilingual-mpnet-base-v2"
EMBEDDING_DIM = 768

# The SentenceTransformer wrapper defaults max_seq_length to a conservative
# 128 tokens, which would silently truncate longer publication abstracts or
# member bios. The underlying XLM-RoBERTa model supports far more — bump it
# here rather than adding a full chunking pipeline, which this project's
# content (short paragraphs, not long documents) doesn't need.
MAX_SEQ_LENGTH = 256


@lru_cache(maxsize=1)
def _get_model():
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer(MODEL_NAME)
    model.max_seq_length = MAX_SEQ_LENGTH
    return model


def embed(text: str) -> list[float]:
    """Embed a single string. Returns a unit-norm 768-dim vector."""
    return embed_batch([text])[0]


def embed_batch(texts: list[str]) -> list[list[float]]:
    """Embed many strings at once — much faster than calling embed() in a
    loop (the model batches internally). Vectors are L2-normalized, so
    cosine similarity between two embeddings is a plain dot product."""
    if not texts:
        return []
    vectors = _get_model().encode(
        texts,
        batch_size=32,
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    return vectors.tolist()
