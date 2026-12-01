"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, Bot, User } from "lucide-react";
import { fadeUp } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type ChatRole = "user" | "assistant";

interface ChatLink {
  label: string;
  href: string;
}

export function MessageBubble({
  role,
  content,
  action,
  results,
}: {
  role: ChatRole;
  content: string;
  action?: ChatLink;
  results?: ChatLink[];
}) {
  const isUser = role === "user";

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={fadeUp}
      className={cn("flex items-start gap-3", isUser && "flex-row-reverse")}
    >
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </span>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-3 text-body-sm leading-relaxed",
          isUser ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
        )}
      >
        <p className="whitespace-pre-line">{content}</p>

        {results && results.length > 0 && (
          <ul className="mt-2.5 space-y-1.5 border-t border-foreground/10 pt-2.5">
            {results.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  className="focus-ring group flex items-start gap-1.5 text-body-sm underline-offset-2 hover:underline"
                >
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-hover:translate-x-0.5" />
                  <span>{r.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {action && (
          <Link
            href={action.href}
            className="focus-ring mt-2 inline-flex items-center gap-1 text-body-sm font-medium underline-offset-2 hover:underline"
          >
            {action.label}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </motion.div>
  );
}
