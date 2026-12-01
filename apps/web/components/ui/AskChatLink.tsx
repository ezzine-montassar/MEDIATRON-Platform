"use client";

import { openChat } from "@/lib/chat/openChat";

/** Renders like a footer link but opens the site-wide assistant widget
 * instead of navigating. */
export function AskChatLink({ label, className }: { label: string; className?: string }) {
  return (
    <button type="button" onClick={() => openChat()} className={className}>
      {label}
    </button>
  );
}
