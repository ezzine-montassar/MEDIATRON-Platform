/** Single source of truth for every tunable knob in the chat pipeline.
 *
 * These values used to be inline `const`s in route.ts / ollama.ts. They are
 * read from the environment now so retrieval and generation behaviour can be
 * adjusted per deployment — and A/B-measured with
 * apps/api/scripts/eval_rag.py — without a code change. Every default below
 * is the exact value the corresponding constant held before extraction, so
 * behaviour is unchanged until an env var is actually set.
 *
 * The RAG_* knobs are mirrored on the API side (apps/api/app/config.py's
 * `rag_*` settings): the offline eval harness reads the API copy, the live
 * chat reads this one. Keep the numbers identical in both `.env` files.
 */

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function str(name: string, fallback: string): string {
  const raw = process.env[name];
  return raw === undefined || raw.trim() === "" ? fallback : raw;
}

export const chatConfig = {
  /** Chunks the retrieval step asks the API for. The top `contextChunks`
   * back the LLM prompt; all `topK` back the citation links. */
  topK: num("RAG_TOP_K", 5),

  /** Best-match cosine similarity (0..1) below which a question is treated
   * as off-topic / small talk and answered from the static replies in
   * reply.ts instead of the local LLM — instant, and it stops the small
   * model hallucinating on things it was never given context for.
   *
   * History: 0.35 let "hello thanks for your help" match at 0.38 against
   * bare name fragments; 0.42 keeps real topical matches (observed
   * 0.45–0.75) while filtering that noise floor out. Re-measure with
   * eval_rag.py after any embedding-model change — this number is
   * model-specific. */
  similarityThreshold: num("RAG_SIMILARITY_THRESHOLD", 0.42),

  /** How many retrieved chunks are injected into the LLM context — a subset
   * of topK, because CPU-only inference latency scales with prompt size.
   * The full topK still backs the citation links. */
  contextChunks: num("RAG_CONTEXT_CHUNKS", 3),

  /** Per-chunk character cap inside the LLM context, for the same reason. */
  contextChunkMaxChars: num("RAG_CONTEXT_CHUNK_MAX_CHARS", 600),

  /** Prior conversation turns (user + assistant) the widget sends back with
   * each question. Used to resolve "her" / "it" / "them" in follow-ups and to
   * give the LLM continuity. Kept small — every turn is prompt tokens, and on
   * CPU-only inference that is wall-clock time. */
  historyTurns: num("RAG_HISTORY_TURNS", 6),

  /** The "describe / summarise <one entity>" path (lib/chat/describeIntent.ts)
   * answers from a single full DB record, not the truncated search chunks, so
   * it can afford a longer source and a longer answer than the general RAG
   * path. */
  describe: {
    /** Char cap on the one record (abstract / bio / project description) fed
     * to the LLM. Well above contextChunkMaxChars because it's exactly one
     * record, not three chunks. */
    sourceMaxChars: num("RAG_DESCRIBE_SOURCE_MAX_CHARS", 2000),
    /** Token cap for the summary — a real paragraph, not the one or two
     * sentences the general path is told to give. */
    numPredict: num("OLLAMA_DESCRIBE_NUM_PREDICT", 500),
    /** How many of a member's recent publications the "summarise their work"
     * sub-path feeds the LLM. */
    memberPublications: num("RAG_DESCRIBE_MEMBER_PUBLICATIONS", 5),
  },

  ollama: {
    baseUrl: str("OLLAMA_BASE_URL", "http://localhost:11434"),
    model: str("OLLAMA_MODEL", "llama3.2:3b"),

    /** Low but non-zero: grounded answers should be near-deterministic, a
     * little slack helps phrasing. */
    temperature: num("OLLAMA_TEMPERATURE", 0.3),

    /** Hard cap on generated tokens — bounds worst-case latency on CPU-only
     * inference without needing a mid-sentence cutoff. */
    numPredict: num("OLLAMA_NUM_PREDICT", 300),

    /** fetch() timeout. A grounded answer on CPU-only hardware has been
     * measured at up to ~3 minutes end-to-end (cold model load included),
     * so give it generous room before falling back to a canned reply. */
    timeoutMs: num("OLLAMA_TIMEOUT_MS", 240_000),

    /** Keep the model resident well past Ollama's 5-minute default so a
     * burst of chat activity doesn't repeatedly pay the (very slow, on
     * CPU-only hardware) model-load cost between messages. */
    keepAlive: str("OLLAMA_KEEP_ALIVE", "30m"),
  },
} as const;
