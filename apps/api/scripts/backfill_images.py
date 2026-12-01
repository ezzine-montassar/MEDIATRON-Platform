"""Backfill descriptive cover images for projects, news, and publications.

The redesigned public listings (/projects, /publications, /news) each lead
with an image. Records created before that feature — and the bulk Scopus-
imported publications — have none, so every card falls back to a placeholder.
This attaches a stock tech/science image to every record that still lacks
one, downloading it through the same SSRF-guarded path as the "fetch image
from a URL" buttons in the admin forms (media_helpers.save_image_from_url).

Variety: a ~70-image pool is shuffled with a per-resource seed, then handed
out sequentially in listing order, so any run of 15 rows (one page) is
always 15 distinct images, and the three pages don't line up on the same
picture. Deterministic — a re-run reproduces the same assignment.

Idempotent and resumable: only touches rows whose image column is NULL,
commits per row. With --reassign it also re-rolls rows that currently point
at an earlier backfill image (files under a `*/backfill/` MinIO prefix),
deleting the superseded file; images uploaded by hand are never touched.

Fully reversible:

    docker exec mediatron_db psql -U mediatron -d mediatron -c \\
      "UPDATE projects SET image_media_id=NULL; UPDATE news SET image_media_id=NULL; \\
       UPDATE publications SET cover_image_media_id=NULL \\
       WHERE cover_image_media_id IN (SELECT id FROM media WHERE object_key LIKE '%/backfill/%');"

Run (from apps/api, with MinIO + Postgres up):

    python scripts/backfill_images.py --resource all --reassign

    --resource {projects,news,publications,all}   default: all
    --reassign    also replace images from an earlier backfill run
    --limit N     stop after N records per resource (listing order)
    --sleep S     pause between downloads (default 0.3)
    --dry-run     print the assignment, download / write nothing
"""

import argparse
import random
import sys
import time
from pathlib import Path

# Imported Scopus titles carry non-cp1252 characters (√, ≈, greek…); on
# Windows a redirected stdout defaults to cp1252 and a bare print() of one
# would crash the run. Force UTF-8 and never die on an un-encodable glyph.
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError):
        pass

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import or_, select  # noqa: E402

from app import storage  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.media_helpers import save_image_from_url  # noqa: E402
from app.models import Media, News, Project, Publication  # noqa: E402

_U = "https://images.unsplash.com/photo-{id}?w=1600&q=80&fm=jpg&fit=crop"

# ~70 Unsplash photo ids, each verified to serve image/jpeg directly (no
# redirect). All broadly on-theme for a telecom research lab: networks,
# antennas/radio, data centers, circuit boards, code, AI/data, satellites,
# labs, seminars. Order here doesn't matter — it's shuffled per resource.
POOL: list[str] = [
    "1550751827-4bd374c3f58b", "1526374965328-7f61d4dc18c5", "1487058792275-0ad4aaf24ca7",
    "1558494949-ef010cbdcc31", "1517077304055-6e89abbf09b0", "1454165804606-c3d57bc86b40",
    "1451188502541-13943edb6acb", "1531482615713-2afd69097998", "1523240795612-9a054b0db644",
    "1540575467063-178a50c2df87", "1505373877841-8d25f7d46678", "1524178232363-1fb2b075b655",
    "1591115765373-5207764f72e7", "1517245386807-bb43f82c33c4", "1517486808906-6ca8b3f04846",
    "1559136555-9303baea8ebd", "1552581234-26160f608093", "1573497491765-dccce02b29df",
    "1581091226825-a6a2a5aee158", "1519389950473-47ba0277781c", "1518770660439-4636190af475",
    "1478760329108-5c3ed9d495a0", "1560732488-6b0df240254a", "1544197150-b99a580bb7a8",
    "1573164713988-8665fc963095", "1504384308090-c894fdcc538d", "1526628953301-3e589a6a8b74",
    "1610563166150-b34df4f3bcd6", "1497366216548-37526070297c", "1451187580459-43490279c0fa",
    "1620712943543-bcc4688e7485", "1591808216268-ce0b82787efe", "1550745165-9bc0b252726f",
    "1591370874773-6702e8f12fd8", "1531297484001-80022131f5a1", "1517430816045-df4b7de11d1d",
    "1526304640581-d334cdbbf45e", "1498050108023-c5249f4df085", "1483058712412-4245e9b90334",
    "1461749280684-dccba630e2f6", "1488590528505-98d2b5aba04b", "1531403009284-440f080d1e12",
    "1550439062-609e1531270e", "1504639725590-34d0984388bd", "1550009158-9ebf69173e03",
    "1563770660941-20978e870e26", "1544256718-3bcf237f3974", "1600585154340-be6161a56a0c",
    "1581092160562-40aa08e78837", "1581092918056-0c4c3acd3789", "1451187863213-d1bcbaae3fa3",
    "1614624532983-4ce03382d63d", "1639322537228-f710d846310a", "1639762681485-074b7f938ba0",
    "1526378722484-bd91ca387e72", "1518432031352-d6fc5c10da5a", "1550432163-9cb326104944",
    "1517842645767-c639042777db", "1581276879432-15e50529f34b", "1451188214936-ec16af5ca155",
    "1526666923127-b2970f64b422", "1502920917128-1aa500764cbd", "1573164574511-73c773193279",
    "1487887235947-a955ef187fcc", "1497215728101-856f4ea42174", "1516382799247-87df95d790b7",
    "1504868584819-f8e8b4b6d7e3", "1531973576160-7125cd663d86", "1544006659-f0b21884ce1d",
    "1526498460520-4c246339dccb",
]


def _resource_pool(resource: str) -> list[str]:
    ids = list(POOL)
    random.Random(f"mediatron-images::{resource}").shuffle(ids)
    return [_U.format(id=i) for i in ids]


def _candidates(pool: list[str], idx: int) -> list[str]:
    """The image for row `idx`, then the following pool entries as fallbacks
    (only used if a URL is dead) — still distinct within a page."""
    n = len(pool)
    return [pool[(idx + k) % n] for k in range(n)]


def _is_backfill(media: Media | None) -> bool:
    return media is not None and "/backfill/" in media.object_key


def _assign(session, row, column: str, key_prefix: str, candidates: list[str], sleep: float) -> bool:
    old_id = getattr(row, column)
    old_media = session.get(Media, old_id) if old_id else None

    for url in candidates:
        try:
            media = save_image_from_url(url, key_prefix=key_prefix, uploaded_by=None, db=session)
        except Exception as exc:  # noqa: BLE001 - best effort, try the next candidate
            session.rollback()
            print(f"    ! {url.split('?')[0].rsplit('/', 1)[-1]}: {getattr(exc, 'detail', exc)}")
            continue
        setattr(row, column, media.id)
        session.commit()
        if _is_backfill(old_media):  # supersede the earlier backfill file
            try:
                storage.delete_object(old_media.object_key)
                session.delete(old_media)
                session.commit()
            except Exception:  # noqa: BLE001
                session.rollback()
        time.sleep(sleep)
        return True
    return False


def _rows(session, model, column, order_col, reassign: bool, limit: int | None):
    col = getattr(model, column)
    if reassign:
        backfill_ids = select(Media.id).where(Media.object_key.like(f"{column_prefix(model)}/backfill/%"))
        cond = or_(col.is_(None), col.in_(backfill_ids))
    else:
        cond = col.is_(None)
    q = session.query(model).filter(cond).order_by(order_col)
    return q.limit(limit).all() if limit else q.all()


def column_prefix(model) -> str:
    return {Project: "projects", News: "news", Publication: "publications"}[model]


def _run(session, model, column, order_col, label, reassign, limit, sleep, dry) -> None:
    prefix = column_prefix(model)
    pool = _resource_pool(prefix)
    rows = _rows(session, model, column, order_col, reassign, limit)
    print(f"{label}: {len(rows)} to {'re-roll' if reassign else 'fill'} (pool of {len(pool)})")
    for idx, row in enumerate(rows):
        title = getattr(row, "title", getattr(row, "slug", str(row.id)))
        print(f"  #{idx:<4} {str(title)[:72]}")
        if dry:
            continue
        if not _assign(session, row, column, f"{prefix}/backfill/{row.id}", _candidates(pool, idx), sleep):
            print("    -> FAILED (all candidates)")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--resource", choices=["projects", "news", "publications", "all"], default="all")
    ap.add_argument("--reassign", action="store_true")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--sleep", type=float, default=0.3)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    session = SessionLocal()
    try:
        if args.resource in ("projects", "all"):
            _run(session, Project, "image_media_id", Project.created_at.desc(),
                 "projects", args.reassign, args.limit, args.sleep, args.dry_run)
        if args.resource in ("news", "all"):
            _run(session, News, "image_media_id", News.news_date.desc(),
                 "news", args.reassign, args.limit, args.sleep, args.dry_run)
        if args.resource in ("publications", "all"):
            _run(session, Publication, "cover_image_media_id", Publication.publication_date.desc().nulls_last(),
                 "publications", args.reassign, args.limit, args.sleep, args.dry_run)
    finally:
        session.close()
    print("dry run — nothing written." if args.dry_run else "done.")


if __name__ == "__main__":
    main()
