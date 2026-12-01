"""Retrieval evaluation harness for the chatbot's semantic search.

WHY THIS EXISTS
    Every planned improvement to the chatbot — hybrid (lexical + dense)
    search, a cross-encoder reranker, a newer embedding model, prompt
    changes — needs a number attached to it before and after. This script
    runs a fixed set of questions (scripts/data/rag_eval_set.yaml) through
    `app.rag.search()` and scores how well the RETRIEVAL step did:

        Hit@k     did a relevant chunk land in the top `k` results?
        MRR       1 / rank of the first relevant chunk (0 if none in pool)
        Recall    fraction of scored cases with >=1 relevant chunk anywhere
                  in the candidate pool
        Gate acc  did the best-match similarity land on the correct side of
                  rag_similarity_threshold? (i.e. would the live chat have
                  answered vs. fallen back — false-fallback / false-confidence)
        Latency   wall-clock ms for embed + pgvector, per query

    It deliberately does NOT call Ollama. Retrieval quality is what these
    levers actually move, and skipping generation keeps a full run at a few
    seconds and fully deterministic. Answer-level (faithfulness /
    answer-relevance) evaluation is a separate, later step.

USAGE  (run from apps/api/)
    python scripts/eval_rag.py
    python scripts/eval_rag.py --json scripts/runs/2026-08-28.json
    python scripts/eval_rag.py --baseline scripts/runs/baseline.json
    python scripts/eval_rag.py --bootstrap

    scripts/runs/baseline.json is committed; other scripts/runs/*.json are
    git-ignored (ad-hoc comparison runs).

    --json PATH       write the full result (metrics + per-case rows) as JSON
    --baseline PATH   compare headline metrics against a previous --json file;
                      exit non-zero if any regressed by more than --tolerance
    --tolerance N     allowed drop before --baseline fails the run (default 0.02)
    --k N             override top-k for Hit@k (default: settings.rag_top_k)
    --pool N          candidate pool size (default: settings.rag_candidate_pool)
    --set PATH        use a different eval-set YAML
    --bootstrap       print eval-case stubs built from the live rag_chunks
                      table and exit (nothing else runs)

EXIT CODE
    0  ok (or no --baseline given)
    1  a headline metric regressed past --tolerance vs. the baseline
    2  setup problem (empty index, unreachable DB, malformed eval set)
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import embeddings, rag  # noqa: E402
from app.config import settings  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from sqlalchemy import text  # noqa: E402

DEFAULT_SET = Path(__file__).parent / "data" / "rag_eval_set.yaml"
HEADLINE_METRICS = ("hit_at_k", "mrr", "recall", "gate_accuracy")


# --------------------------------------------------------------------------- #
# scoring
# --------------------------------------------------------------------------- #
def _has_positive_selectors(expect: dict) -> bool:
    return bool(
        expect.get("source_types") or expect.get("url_contains") or expect.get("title_matches")
    )


def _is_relevant(result: rag.SearchResult, expect: dict) -> bool:
    """A retrieved chunk is 'relevant' to a case iff it satisfies every
    selector the case specifies. A case with no selectors (smalltalk /
    out_of_scope) has no relevant chunk by definition."""
    if not _has_positive_selectors(expect):
        return False

    source_types = expect.get("source_types") or []
    if source_types and result.source_type not in source_types:
        return False

    meta = result.metadata or {}
    url = meta.get("url") or ""
    url_contains = expect.get("url_contains") or []
    if url_contains and not any(sub in url for sub in url_contains):
        return False

    title = (meta.get("title") or "").lower()
    title_matches = expect.get("title_matches") or []
    if title_matches and not any(sub.lower() in title for sub in title_matches):
        return False

    return True


@dataclass
class CaseResult:
    id: str
    category: str
    lang: str
    scored: bool  # has positive selectors -> Hit@k / MRR / recall apply
    first_relevant_rank: int | None
    hit_at_k: bool
    reciprocal_rank: float
    best_similarity: float
    should_answer: bool | None
    answered: bool  # best_similarity >= threshold
    gate_ok: bool | None
    latency_ms: float
    top_preview: list[str] = field(default_factory=list)


def evaluate_case(db, case: dict, k: int, pool: int, threshold: float) -> CaseResult:
    expect = case.get("expect") or {}
    question = case["question"]

    t0 = time.perf_counter()
    results = rag.search(db, question, limit=pool)
    latency_ms = (time.perf_counter() - t0) * 1000

    first_rank: int | None = None
    for i, r in enumerate(results, start=1):
        if _is_relevant(r, expect):
            first_rank = i
            break

    scored = _has_positive_selectors(expect)
    best_sim = results[0].similarity if results else 0.0
    answered = best_sim >= threshold

    should_answer = expect.get("should_answer")
    gate_ok: bool | None
    if should_answer is None:
        gate_ok = None
    else:
        gate_ok = answered is bool(should_answer)

    return CaseResult(
        id=case["id"],
        category=case.get("category", "uncategorized"),
        lang=case.get("lang", "??"),
        scored=scored,
        first_relevant_rank=first_rank,
        hit_at_k=bool(first_rank and first_rank <= k),
        reciprocal_rank=(1.0 / first_rank) if first_rank else 0.0,
        best_similarity=round(best_sim, 4),
        should_answer=None if should_answer is None else bool(should_answer),
        answered=answered,
        gate_ok=gate_ok,
        latency_ms=round(latency_ms, 1),
        top_preview=[
            f"{r.source_type}:{(r.metadata or {}).get('title', '?')} ({r.similarity:.2f})"
            for r in results[:3]
        ],
    )


def _mean(xs: list[float]) -> float:
    return sum(xs) / len(xs) if xs else 0.0


def aggregate(rows: list[CaseResult], k: int) -> dict:
    scored = [r for r in rows if r.scored]
    gated = [r for r in rows if r.gate_ok is not None]

    def bucket(subset: list[CaseResult]) -> dict:
        s = [r for r in subset if r.scored]
        g = [r for r in subset if r.gate_ok is not None]
        return {
            "n": len(subset),
            "n_scored": len(s),
            "hit_at_k": _mean([1.0 if r.hit_at_k else 0.0 for r in s]),
            "mrr": _mean([r.reciprocal_rank for r in s]),
            "recall": _mean([1.0 if r.first_relevant_rank else 0.0 for r in s]),
            "gate_accuracy": _mean([1.0 if r.gate_ok else 0.0 for r in g]),
            "p50_latency_ms": _percentile([r.latency_ms for r in subset], 50),
            "p95_latency_ms": _percentile([r.latency_ms for r in subset], 95),
        }

    by_category: dict[str, dict] = {}
    for cat in sorted({r.category for r in rows}):
        by_category[cat] = bucket([r for r in rows if r.category == cat])

    by_lang: dict[str, dict] = {}
    for lang in sorted({r.lang for r in rows}):
        by_lang[lang] = bucket([r for r in rows if r.lang == lang])

    false_fallback = [r.id for r in gated if r.should_answer and not r.answered]
    false_confidence = [r.id for r in gated if not r.should_answer and r.answered]

    return {
        "k": k,
        "overall": bucket(rows),
        "by_category": by_category,
        "by_lang": by_lang,
        "false_fallback": false_fallback,
        "false_confidence": false_confidence,
        "misses": [r.id for r in scored if not r.hit_at_k],
    }


def _percentile(xs: list[float], pct: int) -> float:
    if not xs:
        return 0.0
    ordered = sorted(xs)
    idx = min(len(ordered) - 1, int(round((pct / 100) * (len(ordered) - 1))))
    return round(ordered[idx], 1)


# --------------------------------------------------------------------------- #
# reporting
# --------------------------------------------------------------------------- #
def _pct(x: float) -> str:
    return f"{x * 100:5.1f}%"


def print_report(agg: dict, rows: list[CaseResult], k: int) -> None:
    o = agg["overall"]
    print()
    print(f"  RAG retrieval eval — {len(rows)} cases, k={k}, "
          f"pool={settings.rag_candidate_pool}, threshold={settings.rag_similarity_threshold}")
    print(f"  embedding model: {embeddings.MODEL_NAME} ({embeddings.EMBEDDING_DIM}d)")
    print("  " + "-" * 74)
    print(f"  {'':20}  {'n':>4} {'scored':>6}  {'Hit@k':>7} {'MRR':>7} {'Recall':>7} "
          f"{'GateAcc':>8}  {'p50ms':>7} {'p95ms':>7}")

    def line(label: str, b: dict) -> None:
        print(f"  {label:20}  {b['n']:>4} {b['n_scored']:>6}  "
              f"{_pct(b['hit_at_k'])} {b['mrr']:>7.3f} {_pct(b['recall'])} "
              f"{_pct(b['gate_accuracy'])}  {b['p50_latency_ms']:>7.1f} {b['p95_latency_ms']:>7.1f}")

    line("OVERALL", o)
    print("  " + "-" * 74)
    for cat, b in agg["by_category"].items():
        line(cat, b)
    print("  " + "-" * 74)
    for lang, b in agg["by_lang"].items():
        line(f"lang:{lang}", b)
    print("  " + "-" * 74)

    if agg["false_fallback"]:
        print(f"  ! false fallback (should answer, would not): {', '.join(agg['false_fallback'])}")
    if agg["false_confidence"]:
        print(f"  ! false confidence (should NOT answer, would): {', '.join(agg['false_confidence'])}")
    if agg["misses"]:
        print(f"  ! not in top-{k}: {', '.join(agg['misses'])}")
    if not (agg["false_fallback"] or agg["false_confidence"] or agg["misses"]):
        print("  all cases pass")
    print()


def compare_baseline(agg: dict, baseline_path: Path, tolerance: float) -> int:
    try:
        base = json.loads(baseline_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"  cannot read baseline {baseline_path}: {exc}", file=sys.stderr)
        return 2

    base_o = base.get("aggregate", {}).get("overall", {})
    cur_o = agg["overall"]
    regressed = False
    print(f"  vs baseline {baseline_path.name}:")
    for m in HEADLINE_METRICS:
        b, c = base_o.get(m, 0.0), cur_o.get(m, 0.0)
        delta = c - b
        flag = ""
        if delta < -tolerance:
            flag = "  <-- REGRESSION"
            regressed = True
        print(f"    {m:16} {b:6.3f} -> {c:6.3f}  ({delta:+.3f}){flag}")
    print()
    return 1 if regressed else 0


# --------------------------------------------------------------------------- #
# bootstrap
# --------------------------------------------------------------------------- #
def bootstrap(db, per_type: int = 4) -> None:
    """Print eval-case stubs from whatever is really in rag_chunks now."""
    rows = db.execute(
        text(
            """
            SELECT source_type,
                   metadata->>'title' AS title,
                   metadata->>'url'   AS url
            FROM rag_chunks
            WHERE metadata->>'title' IS NOT NULL
            ORDER BY random()
            """
        )
    ).all()

    seen: dict[str, int] = defaultdict(int)
    print("  # --- generated by eval_rag.py --bootstrap — reword each `question` ---")
    print("  cases:")
    for source_type, title, url in rows:
        if seen[source_type] >= per_type:
            continue
        seen[source_type] += 1
        slug = "".join(c if c.isalnum() else "-" for c in title.lower())[:40].strip("-")
        print(f"""    - id: bootstrap-{source_type}-{slug}
      question: "{title}"   # TODO reword as a real visitor question
      lang: en
      category: {source_type}
      expect:
        should_answer: true
        source_types: [{source_type}]
        url_contains: ["{url or ''}"]
        title_matches: ["{title}"]
""")
    if not rows:
        print("  # (rag_chunks is empty — run scripts/build_rag_index.py first)")


# --------------------------------------------------------------------------- #
# main
# --------------------------------------------------------------------------- #
def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--set", type=Path, default=DEFAULT_SET)
    ap.add_argument("--json", type=Path, default=None)
    ap.add_argument("--baseline", type=Path, default=None)
    ap.add_argument("--tolerance", type=float, default=0.02)
    ap.add_argument("--k", type=int, default=settings.rag_top_k)
    ap.add_argument("--pool", type=int, default=settings.rag_candidate_pool)
    ap.add_argument("--bootstrap", action="store_true")
    args = ap.parse_args()

    db = SessionLocal()
    try:
        chunk_count = db.execute(text("SELECT count(*) FROM rag_chunks")).scalar_one()
        if chunk_count == 0:
            print("  rag_chunks is empty — run:  python scripts/build_rag_index.py",
                  file=sys.stderr)
            return 2

        if args.bootstrap:
            bootstrap(db)
            return 0

        try:
            doc = yaml.safe_load(args.set.read_text(encoding="utf-8")) or {}
            cases = doc["cases"]
            assert isinstance(cases, list) and cases
        except (OSError, KeyError, AssertionError, yaml.YAMLError) as exc:
            print(f"  malformed eval set {args.set}: {exc}", file=sys.stderr)
            return 2

        print(f"  indexed chunks: {chunk_count}  |  eval cases: {len(cases)}")
        print("  warming up embedding model (load cost excluded from latency)...")
        embeddings.embed("warmup")

        rows = [
            evaluate_case(db, c, args.k, args.pool, settings.rag_similarity_threshold)
            for c in cases
        ]
    finally:
        db.close()

    agg = aggregate(rows, args.k)
    print_report(agg, rows, args.k)

    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "settings": {
                "embedding_model": embeddings.MODEL_NAME,
                "embedding_dim": embeddings.EMBEDDING_DIM,
                "k": args.k,
                "pool": args.pool,
                "similarity_threshold": settings.rag_similarity_threshold,
            },
            "aggregate": agg,
            "cases": [vars(r) for r in rows],
        }
        args.json.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        print(f"  wrote {args.json}")

    if args.baseline:
        return compare_baseline(agg, args.baseline, args.tolerance)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
