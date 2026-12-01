import { cn } from "@/lib/utils";

/**
 * Horizontal wrapper for page content.
 *
 * - `size="wide"` (default) — the width used by every content section, so the
 *   site keeps only a small left/right margin on large screens.
 * - `size="narrow"` — the tighter frame width, reserved for the chrome
 *   (navbar, footer) and anything that must stay aligned with it.
 */
export function Container({
  children,
  className,
  size = "wide",
}: {
  children: React.ReactNode;
  className?: string;
  size?: "wide" | "narrow";
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-6 md:px-8",
        size === "narrow" ? "max-w-content" : "max-w-wide",
        className,
      )}
    >
      {children}
    </div>
  );
}
