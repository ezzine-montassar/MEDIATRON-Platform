import { NextRequest, NextResponse } from "next/server";
import { ragApi, type RagSearchResultApiOut } from "@/lib/api";
import { chatConfig } from "@/lib/chat/config";
import { tryDescribeReply } from "@/lib/chat/describeIntent";
import {
  logChatQuery,
  type ChatAnsweredBy,
  type ChatFallbackReason,
  type ChatRetrievedItem,
  type ChatRouteTaken,
} from "@/lib/chat/log";
import { getReply, type ChatReply } from "@/lib/chat/reply";
import { ollamaChat, type OllamaChatMessage } from "@/lib/chat/ollama";
import { tryTopicListingReply } from "@/lib/chat/listingIntent";
import { tryAuthorPublicationsReply, tryTopicPublicationsReply } from "@/lib/chat/publicationsIntent";

// This route is the chat widget's brain. In order:
//
//   1. "summarise / describe <one entity>" (lib/chat/describeIntent.ts) —
//      resolves the paper / member / project / news item the visitor (or the
//      previous turn) is asking about and summarises its full DB record.
//   2. "all publications of <member>" / "publications about <topic>"
//      (lib/chat/publicationsIntent.ts) — exhaustive DB lookups.
//   3. semantic search over the lab's content (apps/api rag_chunks, see
//      apps/api/app/rag.py) → a local LLM (Ollama) writes a grounded answer.
//   4. small talk / off-topic (low best-match similarity) → the static topic
//      replies in lib/chat/reply.ts, instant, no LLM.
//
// The widget POSTs { q, sid, history }. `history` (recent user/assistant
// turns) lets a follow-up like "summarise her publications" or "tell me more
// about it" resolve "her" / "it" against what was just said, and gives the
// LLM continuity. GET is kept for the empty-state ping only.
//
// Every retrieval/generation knob lives in lib/chat/config.ts (env-backed).

const SYSTEM_PROMPT = `You are the MEDIATRON research lab's assistant, answering visitors' questions on the lab's website.

Answer ONLY using the context below — it was retrieved from the lab's real database. Never invent names, publications, dates, or any fact not present in the context.

If the context doesn't contain a good answer to the question, say so plainly and suggest the visitor browse the relevant page or contact the lab, rather than guessing.

Be concise, friendly, and natural — a couple of sentences is usually enough. Synthesize the context into a real answer; don't repeat it verbatim.`;

interface HistoryTurn {
  role: "user" | "assistant";
  content: string;
}

function parseHistory(raw: unknown): HistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (t): t is HistoryTurn =>
        !!t &&
        (t.role === "user" || t.role === "assistant") &&
        typeof t.content === "string" &&
        t.content.trim().length > 0,
    )
    .map((t) => ({ role: t.role, content: t.content.slice(0, 800) }))
    .slice(-chatConfig.historyTurns);
}

/** Recent turns as one blob, for the intent resolvers' coreference lookup
 * ("her" / "it" → whoever/whatever the last couple of turns named). */
function contextText(history: HistoryTurn[]): string {
  return history.slice(-4).map((t) => t.content).join("  ");
}

/** Recent turns as chat messages, so the RAG answer reads as a continuation. */
function historyMessages(history: HistoryTurn[]): OllamaChatMessage[] {
  return history.map((t) => ({ role: t.role, content: t.content.slice(0, 500) }));
}

function buildContextBlock(results: RagSearchResultApiOut[]): string {
  return results
    .slice(0, chatConfig.contextChunks)
    .map((r, i) => {
      const content =
        r.content.length > chatConfig.contextChunkMaxChars
          ? `${r.content.slice(0, chatConfig.contextChunkMaxChars)}…`
          : r.content;
      return `### Source ${i + 1}: ${r.metadata.title ?? r.source_type}\n${content}`;
    })
    .join("\n\n");
}

function buildResultLinks(results: RagSearchResultApiOut[]): { label: string; href: string }[] {
  const seen = new Set<string>();
  const links: { label: string; href: string }[] = [];
  for (const r of results) {
    if (!r.metadata.title || !r.metadata.url || seen.has(r.metadata.url)) continue;
    seen.add(r.metadata.url);
    links.push({ label: r.metadata.title, href: r.metadata.url });
  }
  return links;
}

// What actually happened on a request — assembled by the branches below and
// handed to logChatQuery() so retrieval quality can be tuned from real
// traffic (see lib/chat/log.ts, apps/api/app/chat_log.py).
interface ChatTrace {
  routeTaken: ChatRouteTaken;
  answeredBy: ChatAnsweredBy;
  fallbackReason?: ChatFallbackReason;
  topSimilarity?: number;
  resultsCount: number;
  retrieved: ChatRetrievedItem[];
  retrievalMs?: number;
  generationMs?: number;
}

async function buildRagReply(
  rawQuery: string,
  history: HistoryTurn[],
): Promise<{ reply: ChatReply; trace: ChatTrace }> {
  const t0 = performance.now();
  const results = await ragApi.search(rawQuery, chatConfig.topK);
  const retrievalMs = Math.round(performance.now() - t0);

  const common = {
    resultsCount: results.length,
    retrieved: results.slice(0, chatConfig.topK).map((r) => ({
      source_type: r.source_type,
      title: r.metadata.title,
      url: r.metadata.url,
      similarity: r.similarity,
    })),
    retrievalMs,
    topSimilarity: results[0]?.similarity,
  };

  if (results.length === 0 || results[0].similarity < chatConfig.similarityThreshold) {
    return {
      reply: getReply(rawQuery),
      trace: {
        ...common,
        routeTaken: "static_fallback",
        answeredBy: "static",
        fallbackReason: results.length === 0 ? "no_results" : "low_similarity",
      },
    };
  }

  try {
    const g0 = performance.now();
    const answer = await ollamaChat([
      { role: "system", content: `${SYSTEM_PROMPT}\n\nContext:\n${buildContextBlock(results)}` },
      ...historyMessages(history),
      { role: "user", content: rawQuery },
    ]);
    return {
      reply: { answer, results: buildResultLinks(results) },
      trace: { ...common, routeTaken: "rag", answeredBy: "llm", generationMs: Math.round(performance.now() - g0) },
    };
  } catch {
    // Retrieval worked but the local model is down/slow — same canned reply
    // as any other failure, but the retrieval trace is still worth logging.
    return {
      reply: getReply(rawQuery),
      trace: { ...common, routeTaken: "static_fallback", answeredBy: "static", fallbackReason: "ollama_error" },
    };
  }
}

async function respond(q: string, sessionId: string | null, history: HistoryTurn[]): Promise<NextResponse> {
  if (!q) {
    const reply: ChatReply = { answer: "Ask me anything about the lab's members, publications, projects or events." };
    return NextResponse.json(reply);
  }

  const started = performance.now();
  const ctx = contextText(history);
  let reply: ChatReply;
  let trace: ChatTrace;

  try {
    // 1. "summarise / describe this one thing" — the entity may be named in
    //    `q` or only in the recent conversation (ctx).
    const describeReply = await tryDescribeReply(q, { contextText: ctx });
    if (describeReply) {
      reply = describeReply;
      // The describe path is LLM-first; it only skips the model when there's
      // literally nothing to summarise or Ollama is down.
      trace = {
        routeTaken: "describe_entity",
        answeredBy: "llm",
        resultsCount: describeReply.results?.length ?? 0,
        retrieved: [],
      };
    } else {
      // 2. exhaustive publication lookups (author name may be in ctx too).
      const authorReply =
        (await tryAuthorPublicationsReply(q)) ??
        (ctx ? await tryAuthorPublicationsReply(q, { contextText: ctx }) : null);
      // 3. "all <projects / events / members / …> about <topic>" — multi-
      //    resource faceted listing (single-type "publications about X" stays
      //    with tryTopicPublicationsReply below).
      const listingReply = authorReply ? null : await tryTopicListingReply(q);
      const topicReply = authorReply || listingReply ? null : await tryTopicPublicationsReply(q);
      const structured = authorReply ?? listingReply ?? topicReply;
      if (structured) {
        reply = structured;
        trace = {
          routeTaken: authorReply
            ? "author_publications"
            : listingReply
              ? "topic_listing"
              : "topic_publications",
          answeredBy: "structured",
          resultsCount: structured.results?.length ?? 0,
          retrieved: [],
        };
      } else {
        // 4 + 5. semantic RAG, then static fallback.
        ({ reply, trace } = await buildRagReply(q, history));
      }
    }
  } catch {
    // RAG search or the structured-intent DB lookups are unreachable —
    // degrade gracefully to the static topic replies rather than surface an
    // error to the visitor.
    reply = getReply(q);
    trace = {
      routeTaken: "static_fallback",
      answeredBy: "static",
      fallbackReason: "search_error",
      resultsCount: 0,
      retrieved: [],
    };
  }

  await logChatQuery({
    sessionId,
    question: q,
    routeTaken: trace.routeTaken,
    answeredBy: trace.answeredBy,
    fallbackReason: trace.fallbackReason,
    topSimilarity: trace.topSimilarity,
    resultsCount: trace.resultsCount,
    retrieved: trace.retrieved,
    resultLinks: reply.results ?? [],
    answerChars: reply.answer.length,
    totalMs: Math.round(performance.now() - started),
    retrievalMs: trace.retrievalMs,
    generationMs: trace.generationMs,
  });

  return NextResponse.json(reply);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}) as Record<string, unknown>);
  const q = typeof body.q === "string" ? body.q.trim() : "";
  const sessionId = typeof body.sid === "string" ? body.sid : null;
  return respond(q, sessionId, parseHistory(body.history));
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  const sessionId = req.nextUrl.searchParams.get("sid");
  return respond(q, sessionId, []);
}
