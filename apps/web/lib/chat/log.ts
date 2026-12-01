/** Best-effort telemetry for the chat pipeline. Every /api/assistant call
 * posts a structured trace to the API (POST /rag/query-log) so
 * rag_similarity_threshold and later retrieval changes can be judged against
 * real traffic, and so the questions that fell back to a canned reply are
 * captured as a list to mine.
 *
 * This never throws and is time-boxed so it can never delay the visitor's
 * reply. Anonymous: no IP / user id — only an ephemeral per-widget-mount
 * session id passed through from the browser.
 */

import { ragApi } from "@/lib/api";

export type ChatRouteTaken =
  | "rag"
  | "describe_entity"
  | "author_publications"
  | "topic_publications"
  | "topic_listing"
  | "static_fallback"
  | "empty_query";

export type ChatAnsweredBy = "llm" | "structured" | "static";

export type ChatFallbackReason = "low_similarity" | "no_results" | "ollama_error" | "search_error";

export interface ChatRetrievedItem {
  source_type: string;
  title?: string;
  url?: string;
  similarity: number;
}

export interface ChatQueryTrace {
  sessionId?: string | null;
  question: string;
  lang?: string | null;
  routeTaken: ChatRouteTaken;
  answeredBy: ChatAnsweredBy;
  fallbackReason?: ChatFallbackReason;
  topSimilarity?: number;
  resultsCount: number;
  retrieved: ChatRetrievedItem[];
  resultLinks: { label: string; href: string }[];
  answerChars: number;
  totalMs?: number;
  retrievalMs?: number;
  generationMs?: number;
  error?: string;
}

const FR_MARKERS =
  /\b(le|la|les|des|une?|est|sont|quels?|quelles?|qui|quoi|comment|pourquoi|où|publications?|recherche|laboratoire|membres?|projets?|travaux|donne|montre|avez)\b|[àâçéèêëîïôûùü]/i;
const EN_MARKERS =
  /\b(the|an?|is|are|what|who|how|why|where|which|publications?|research|lab|members?|projects?|show|find|give|tell|does|do)\b/i;

/** Cheap, dependency-free EN/FR guess for a per-language breakdown — not
 * load-bearing, just a bucket label. Defaults to "en". */
export function detectLang(q: string): "en" | "fr" | "other" {
  const fr = (q.match(FR_MARKERS) || []).length;
  const en = (q.match(EN_MARKERS) || []).length;
  if (fr === 0 && en === 0) return "other";
  return fr > en ? "fr" : "en";
}

/** A throwaway id that groups the turns of one conversation (one widget
 * mount). A real UUID when the browser exposes crypto.randomUUID() (secure
 * context / localhost); a good-enough fallback otherwise. */
export function newSessionId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

const LOG_TIMEOUT_MS = 2000;

export async function logChatQuery(trace: ChatQueryTrace): Promise<void> {
  try {
    await Promise.race([
      ragApi.logQuery({
        session_id: trace.sessionId ?? null,
        question: trace.question,
        lang: trace.lang ?? detectLang(trace.question),
        route_taken: trace.routeTaken,
        answered_by: trace.answeredBy,
        fallback_reason: trace.fallbackReason,
        top_similarity: trace.topSimilarity,
        results_count: trace.resultsCount,
        retrieved: trace.retrieved,
        result_links: trace.resultLinks,
        answer_chars: trace.answerChars,
        total_ms: trace.totalMs,
        retrieval_ms: trace.retrievalMs,
        generation_ms: trace.generationMs,
        error: trace.error,
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("log timeout")), LOG_TIMEOUT_MS)),
    ]);
  } catch {
    // telemetry is best-effort — a logging failure must never affect the reply
  }
}
