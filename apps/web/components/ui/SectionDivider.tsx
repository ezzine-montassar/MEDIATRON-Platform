"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { MarqueeRow } from "@/components/motion/MarqueeRow";
import { keywordMarquee } from "@/lib/data/site";
import { Container } from "./Container";

export function SectionDivider({ variant = "line" }: { variant?: "line" | "marquee" }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  if (variant === "marquee") {
    return (
      <div ref={ref} className="border-y border-border bg-muted py-4">
        <MarqueeRow items={keywordMarquee} />
      </div>
    );
  }

  return (
    <div ref={ref} className="relative py-2">
      <Container>
        <motion.div
          initial={{ scaleX: 0 }}
          animate={isInView ? { scaleX: 1 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="h-px origin-left bg-gradient-to-r from-transparent via-primary/60 to-transparent"
        />
      </Container>
    </div>
  );
}
