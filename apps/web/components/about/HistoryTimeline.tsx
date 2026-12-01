import { Reveal } from "@/components/motion/Reveal";
import { StaggerList, StaggerItem } from "@/components/motion/StaggerList";
import { Badge } from "@/components/ui/Badge";
import { directorTimeline } from "@/lib/data/site";

export function HistoryTimeline() {
  return (
    <div>
      <Reveal>
        <h2 className="font-display text-heading-1">A history of leadership</h2>
      </Reveal>
      <StaggerList className="relative mt-12 space-y-10 border-l border-border pl-8">
        {directorTimeline.map((entry) => (
          <StaggerItem key={entry.name} className="relative">
            <span className="absolute -left-[2.4rem] top-1 h-3 w-3 rounded-full border-2 border-primary bg-background" />
            <p className="font-display text-heading-3">{entry.name}</p>
            <p className="mt-1 text-body-sm text-muted-foreground">{entry.role}</p>
            {entry.since && (
              <Badge variant="neutral" className="mt-3">
                {entry.since}
              </Badge>
            )}
          </StaggerItem>
        ))}
      </StaggerList>
    </div>
  );
}
