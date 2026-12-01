import { cn } from "@/lib/utils";

export function MarqueeRow({ items, className }: { items: string[]; className?: string }) {
  const loop = [...items, ...items];

  return (
    <div className={cn("group relative flex overflow-hidden", className)} aria-hidden={false}>
      <div className="flex shrink-0 animate-marquee gap-8 pr-8 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {loop.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className="flex shrink-0 items-center gap-3 font-mono text-label uppercase tracking-widest text-muted-foreground"
          >
            {item}
            <span className="text-muted-foreground">&bull;</span>
          </span>
        ))}
      </div>
    </div>
  );
}
