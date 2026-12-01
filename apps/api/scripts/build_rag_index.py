"""(Re)build the chatbot's semantic search index (rag_chunks) from every
confirmed member, publication, project, news item, and event.

Idempotent — safe to run any time content changes; it always fully rebuilds
rather than diffing, which is cheap at this project's scale (~1,000 records,
well under a minute on CPU). Same logic also runs on-demand via
POST /rag/reindex (lab_head only) — this script is for the initial backfill
and for manual/cron use without needing HTTP access.

Run:

    python scripts/build_rag_index.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import rag  # noqa: E402
from app.db import SessionLocal  # noqa: E402


def main() -> None:
    db = SessionLocal()
    try:
        counts = rag.full_reindex(db)
    finally:
        db.close()

    print("RAG index rebuilt:")
    for source_type in rag.SOURCE_TYPES:
        print(f"  {source_type}: {counts[source_type]}")
    print(f"  total chunks: {counts['total']}")
    print(f"  removed stale chunks: {counts['deleted_stale']}")


if __name__ == "__main__":
    main()
