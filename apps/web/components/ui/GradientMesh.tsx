import { cn } from "@/lib/utils";

/** Decorative ambient background blobs — purely visual, aria-hidden. */
export function GradientMesh({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />
      <div className="absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-signal-400/20 blur-[120px]" />
      <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-abyss-700/10 blur-[100px] dark:bg-signal-400/10" />
    </div>
  );
}
