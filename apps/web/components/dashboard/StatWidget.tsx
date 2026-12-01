import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatWidget({
  label,
  value,
  icon: Icon,
  className,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border border-border bg-card p-6", className)}>
      <div className="flex items-center justify-between">
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-foreground">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 font-display text-heading-1">{value}</p>
    </div>
  );
}
