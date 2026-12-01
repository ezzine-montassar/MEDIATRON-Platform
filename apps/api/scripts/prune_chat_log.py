"""Delete chat_queries rows older than settings.chat_query_retention_days.

The API already runs this nightly (app/main.py's in-process scheduler);
this script is for manual use or an external cron without HTTP access —
same pattern as scripts/build_rag_index.py.

    python scripts/prune_chat_log.py
    python scripts/prune_chat_log.py --days 30
    python scripts/prune_chat_log.py --dry-run
"""
import argparse
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func, select  # noqa: E402

from app import chat_log  # noqa: E402
from app.config import settings  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.models import ChatQuery  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=settings.chat_query_retention_days)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    db = SessionLocal()
    try:
        cutoff = datetime.now(timezone.utc) - timedelta(days=args.days)
        stale = db.execute(
            select(func.count()).select_from(ChatQuery).where(ChatQuery.created_at < cutoff)
        ).scalar_one()
        if args.dry_run:
            print(f"would delete {stale} rows older than {args.days}d (cutoff {cutoff:%Y-%m-%d})")
            return
        deleted = chat_log.prune_old(db, args.days)
        print(f"deleted {deleted} rows older than {args.days}d")
    finally:
        db.close()


if __name__ == "__main__":
    main()
