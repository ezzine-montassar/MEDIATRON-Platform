"""Terminal view of the chat query log — route mix, fallback rate, the RAG
similarity distribution on real traffic, latency, and the recent questions
that fell back to a canned reply despite a measurable similarity (the list
to mine when deciding whether rag_similarity_threshold is set right).

Same data as GET /rag/query-log, without the auth dance.

    python scripts/chat_log_report.py
    python scripts/chat_log_report.py --days 7 --limit 40
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import chat_log  # noqa: E402
from app.config import settings  # noqa: E402
from app.db import SessionLocal  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--limit", type=int, default=25)
    args = ap.parse_args()

    db = SessionLocal()
    try:
        rep = chat_log.build_report(db, days=args.days, recent_limit=args.limit)
    finally:
        db.close()

    print(f"\n  chat log — last {rep['window_days']}d — {rep['total']} queries "
          f"(threshold={settings.rag_similarity_threshold})")
    if not rep["total"]:
        print("  (nothing logged yet — the widget writes a row per question)\n")
        return

    print("  " + "-" * 66)
    for route, n in sorted(rep["by_route"].items(), key=lambda kv: -kv[1]):
        print(f"  {route:24} {n:6}  ({n / rep['total'] * 100:4.0f}%)")
    print("  " + "-" * 66)
    print(f"  fallback rate            {rep['fallback_rate']}")
    print(f"  llm answer rate          {rep['llm_answer_rate']}")
    sim = rep["rag_top_similarity"]
    print(f"  RAG top-similarity       median {sim['median']}   p10 {sim['p10']}   min {sim['min']}")
    lat = rep["latency_ms"]
    print(f"  end-to-end latency (ms)  p50 {lat['p50']}   p95 {lat['p95']}")
    print("  " + "-" * 66)

    misses = rep["near_miss_fallbacks"]
    if misses:
        print(f"  near-miss fallbacks (had similarity, still fell back):")
        for m in misses[: args.limit]:
            print(f"    {m['created_at'][:16]}  sim={m['top_similarity']}  [{m['lang'] or '??'}]  {m['question'][:64]}")
    else:
        print("  no near-miss fallbacks in the window")
    print()


if __name__ == "__main__":
    main()
