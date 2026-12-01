import { cn } from "@/lib/utils";
import { Container } from "./Container";

type SectionVariant = "paper" | "navy" | "mist";

const variantClasses: Record<SectionVariant, string> = {
  paper: "bg-background text-foreground",
  navy: "bg-abyss-950 text-mist-50 noise-overlay",
  mist: "bg-muted text-foreground",
};

export function Section({
  children,
  className,
  containerClassName,
  variant = "paper",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  containerClassName?: string;
  variant?: SectionVariant;
  id?: string;
}) {
  return (
    <section id={id} className={cn("relative py-24 md:py-32 lg:py-36", variantClasses[variant], className)}>
      <Container className={containerClassName}>{children}</Container>
    </section>
  );
}
