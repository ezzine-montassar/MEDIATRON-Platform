import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
  /** "light" forces the on-dark-hero appearance regardless of the theme toggle (e.g. over the navy hero). */
  variant?: "auto" | "light";
}

export function Logo({ className, showWordmark = true, variant = "auto" }: LogoProps) {
  const markClass = variant === "light" ? "fill-primary" : "fill-abyss-900 dark:fill-primary";
  const glyphClass = variant === "light" ? "text-abyss-950" : "text-primary dark:text-abyss-950";
  const subtitleClass = variant === "light" ? "text-mist-300" : "text-muted-foreground";

  return (
    <Link href="/" className={cn("group flex items-center gap-1.5", className)}>
      <svg width="34" height="34" viewBox="0 0 34 34" fill="none" className="shrink-0">
        <polygon points="17,1 31,9 31,25 17,33 3,25 3,9" className={cn("transition-colors", markClass)} />
        <path
          d="M9 23V11l8 7 8-7v12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={glyphClass}
          fill="none"
        />
      </svg>
      {showWordmark && (
        <span className="flex flex-col items-center leading-none">
          <span className="font-display text-base font-semibold tracking-tight">MEDIATRON</span>
          <span className={cn("font-mono text-[0.45rem] uppercase tracking-wide", subtitleClass)}>
            Networks &amp; Telecom
          </span>
        </span>
      )}
    </Link>
  );
}
