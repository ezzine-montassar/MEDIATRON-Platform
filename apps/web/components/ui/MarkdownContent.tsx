import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

/** Renders News/Events body text as Markdown (bold, links, lists, headings)
 * instead of plain text — content is authored as Markdown in the lab-head
 * admin form. No raw HTML is ever rendered, so this stays safe by
 * construction (react-markdown strips HTML nodes by default). */
export function MarkdownContent({ content, className }: { content: string; className?: string }) {
  return (
    <div className={cn("space-y-4 text-body-lg text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4", className)}>
      <ReactMarkdown
        components={{
          h1: ({ children }) => <h2 className="font-display text-heading-2 text-foreground">{children}</h2>,
          h2: ({ children }) => <h3 className="font-display text-heading-3 text-foreground">{children}</h3>,
          h3: ({ children }) => <h4 className="font-display text-heading-3 text-foreground">{children}</h4>,
          p: ({ children }) => <p>{children}</p>,
          ul: ({ children }) => <ul className="list-inside list-disc space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-inside list-decimal space-y-1">{children}</ol>,
          strong: ({ children }) => <strong className="text-foreground">{children}</strong>,
          a: ({ href, children }) => (
            <a href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
