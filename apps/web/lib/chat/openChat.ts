/** Site-wide hook for opening the MEDIATRON assistant widget from anywhere
 * (the Home CTA, the footer link, …). The widget lives in the site layout and
 * listens for this event, so callers don't need a shared context or store. */

export const CHAT_OPEN_EVENT = "mediatron:open-chat";

/** Open the floating assistant. Optionally send a first question straight away.
 * Safe to call during SSR (no-op). */
export function openChat(options?: { prompt?: string }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CHAT_OPEN_EVENT, { detail: options ?? {} }));
}

export interface ChatOpenDetail {
  prompt?: string;
}
