/** Thin client for a locally-running Ollama server — no API key, no
 * per-token cost. Plain fetch against Ollama's native /api/chat endpoint,
 * no SDK needed. See https://github.com/ollama/ollama/blob/main/docs/api.md
 *
 * Every tunable (base URL, model, temperature, token cap, timeout,
 * keep_alive) is read from lib/chat/config.ts — env-backed, documented there.
 */

import { chatConfig } from "./config";

export interface OllamaChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Throws on any failure (Ollama not running, model not pulled, etc.) —
 * callers should catch this and fall back to a canned reply rather than
 * surface a raw error to the chat widget.
 *
 * `opts.numPredict` overrides the default token cap for callers that need a
 * longer answer (the "describe / summarise" path). */
export async function ollamaChat(
  messages: OllamaChatMessage[],
  opts?: { numPredict?: number },
): Promise<string> {
  const { baseUrl, model, temperature, numPredict, timeoutMs, keepAlive } = chatConfig.ollama;

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: false,
      options: { temperature, num_predict: opts?.numPredict ?? numPredict },
      keep_alive: keepAlive,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    throw new Error(`Ollama request failed: ${res.status} ${await res.text().catch(() => "")}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content?.trim();
  if (!content) {
    throw new Error("Ollama returned an empty response");
  }
  return content;
}
