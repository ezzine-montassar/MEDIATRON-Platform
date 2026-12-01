import { cn } from "@/lib/utils";

type BadgeVariant = "lime" | "cyan" | "neutral";

const variantClasses: Record<BadgeVariant, string> = {
  lime: "bg-primary text-primary-foreground",
  cyan: "bg-signal-400/15 text-signal-700 dark:text-signal-300 border border-signal-400/30",
  neutral: "bg-muted text-muted-foreground border border-border",
};

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-label uppercase tracking-wider",
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
