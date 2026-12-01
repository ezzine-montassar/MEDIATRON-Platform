"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Minus, Sparkles } from "lucide-react";
import { quickSuggestions, type ChatAction, type ChatReply } from "@/lib/chat/reply";
import { newSessionId } from "@/lib/chat/log";
import { CHAT_OPEN_EVENT, type ChatOpenDetail } from "@/lib/chat/openChat";
import { MessageBubble, type ChatRole } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";
import { ChatComposer } from "./ChatComposer";

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  action?: ChatAction;
  results?: ChatAction[];
}

const greeting: ChatMessage = {
  id: "msg-0",
  role: "assistant",
  content:
    "Hi! I'm the MEDIATRON assistant. I can help you find members, publications, projects or events on this site.",
};

// One open state: hovering or clicking the launcher — and the "Ask MEDIATRON"
// buttons around the site — all open the same large panel, docked bottom-right,
// with the rest of the page dimmed and blurred behind it. Clicking anywhere
// outside the panel (or pressing Escape) closes it.
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([greeting]);
  const [isTyping, setIsTyping] = useState(false);
  const [sessionId] = useState(newSessionId);
  const idRef = useRef(0);
  const scrollAnchorRef = useRef<HTMLDivElement>(null);

  function nextId() {
    idRef.current += 1;
    return `msg-${idRef.current}`;
  }

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isTyping, open]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isTyping) return;

      // Recent turns for follow-up coreference ("summarise her publications")
      // and LLM continuity — captured before the new question is appended.
      const history = messages
        .filter((m) => m.id !== greeting.id)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, { id: nextId(), role: "user", content: trimmed }]);
      setIsTyping(true);

      const minDelay = new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 200));

      try {
        const [reply] = await Promise.all([
          fetch("/api/assistant", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ q: trimmed, sid: sessionId, history }),
          }).then((res) => {
            if (!res.ok) throw new Error(`Request failed: ${res.status}`);
            return res.json() as Promise<ChatReply>;
          }),
          minDelay,
        ]);
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: "assistant", content: reply.answer, action: reply.action, results: reply.results },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            role: "assistant",
            content: "Sorry, I'm having trouble reaching the lab's data right now — please try again in a moment.",
          },
        ]);
      } finally {
        setIsTyping(false);
      }
    },
    [isTyping, messages, sessionId],
  );

  // Let anywhere on the site open the assistant (Home CTA, footer link, …).
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    function handleOpen(event: Event) {
      const detail = (event as CustomEvent<ChatOpenDetail>).detail ?? {};
      setOpen(true);
      if (detail.prompt) {
        const prompt = detail.prompt;
        // Wait for the panel to mount before sending the first question.
        setTimeout(() => sendRef.current(prompt), 120);
      }
    }
    window.addEventListener(CHAT_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(CHAT_OPEN_EVENT, handleOpen);
  }, []);

  // While open: lock the page behind it and let Escape close it.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[60] bg-abyss-950/50 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-6 right-6 z-[70]">
        <AnimatePresence mode="wait">
          {open ? (
            <motion.div
              key="panel"
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex h-[min(880px,calc(100vh-3rem))] w-[min(1000px,calc(100vw-3rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-primary/10 via-card to-card px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Bot className="h-5 w-5" />
                    <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold leading-none text-foreground">
                      MEDIATRON Assistant
                    </p>
                    <p className="mt-1.5 truncate text-body-sm text-muted-foreground">
                      Online · here to help you find your way
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Minimize assistant"
                  className="focus-ring shrink-0 rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Minus className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="mx-auto w-full max-w-3xl space-y-5">
                  {messages.map((m) => (
                    <MessageBubble key={m.id} role={m.role} content={m.content} action={m.action} results={m.results} />
                  ))}
                  {isTyping && <TypingIndicator />}
                  <div ref={scrollAnchorRef} />
                </div>
              </div>

              <div className="border-t border-border px-5 py-4 sm:px-6">
                <div className="mx-auto w-full max-w-3xl">
                  <div className="mb-3 flex flex-wrap gap-2">
                    {quickSuggestions.map((s) => (
                      <button
                        key={s.label}
                        onClick={() => send(s.prompt)}
                        disabled={isTyping}
                        className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-body-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
                      >
                        <Sparkles className="h-3 w-3 text-secondary" />
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <ChatComposer onSend={send} disabled={isTyping} />
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.button
              key="launcher"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => setOpen(true)}
              onClick={() => setOpen(true)}
              aria-label="Open assistant"
              className="focus-ring relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl transition-transform hover:scale-105"
            >
              <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-primary opacity-40" />
              <Bot className="h-8 w-8" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
