import { Fragment } from "react";
import { Badge } from "@/components/ui/Badge";
import { Tooltip } from "@/components/ui/Tooltip";
import { getDefinition, glossaryTermsByLength } from "@/lib/data/glossary";

/** A keyword Badge that gets a hover/focus definition when the term is in the glossary. */
export function TermBadge({ term, className }: { term: string; className?: string }) {
  const definition = getDefinition(term);
  if (!definition) {
    return (
      <Badge variant="neutral" className={className}>
        {term}
      </Badge>
    );
  }

  return (
    <Tooltip content={definition}>
      <Badge variant="neutral" className={`cursor-help decoration-dotted underline-offset-4 ${className ?? ""}`}>
        {term}
      </Badge>
    </Tooltip>
  );
}

const glossaryPattern = new RegExp(
  `\\b(${glossaryTermsByLength.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  "gi",
);

/** Renders prose text with any glossary terms it contains turned into hover/focus definitions. */
export function GlossaryText({ text }: { text: string }) {
  const parts = text.split(glossaryPattern);

  return (
    <>
      {parts.map((part, index) => {
        const definition = getDefinition(part);
        if (!definition) {
          return <Fragment key={index}>{part}</Fragment>;
        }
        return (
          <Tooltip key={index} content={definition}>
            <span className="cursor-help underline decoration-dotted decoration-muted-foreground/60 underline-offset-4">
              {part}
            </span>
          </Tooltip>
        );
      })}
    </>
  );
}
