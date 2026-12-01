"""Send the weekly newsletter digest now.

The API already runs this on a cron (app/main.py's in-process scheduler,
settings.newsletter_digest_cron_day/_hour); this script is for manual use,
for testing against Mailpit, or for an external cron without HTTP access —
same pattern as scripts/prune_chat_log.py.

    python scripts/send_newsletter_digest.py
    python scripts/send_newsletter_digest.py --dry-run
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402

from app.db import SessionLocal  # noqa: E402
from app.models import NewsletterSubscriber  # noqa: E402
from app.newsletter import collect_new_items, send_pending_digests  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="report what would be sent, send nothing")
    args = ap.parse_args()

    if not args.dry_run:
        send_pending_digests()
        return

    db = SessionLocal()
    try:
        subscribers = list(db.execute(select(NewsletterSubscriber)).scalars())
        print(f"{len(subscribers)} subscriber(s)")
        for sub in subscribers:
            items = collect_new_items(db, sub.last_sent_at)
            print(f"  {sub.email}: {len(items)} new item(s) since {sub.last_sent_at:%Y-%m-%d %H:%M} UTC")
            for item in items:
                print(f"    [{item.kind}] {item.title}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
