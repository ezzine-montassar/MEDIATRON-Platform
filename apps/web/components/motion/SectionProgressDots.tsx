"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function SectionProgressDots({ sectionIds }: { sectionIds: string[] }) {
  const [activeId, setActiveId] = useState(sectionIds[0]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        });
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [sectionIds]);

  return (
    <div className="fixed right-6 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
      {sectionIds.map((id) => (
        <a
          key={id}
          href={`#${id}`}
          aria-label={`Go to ${id} section`}
          className="focus-ring group relative flex h-4 w-4 items-center justify-center"
        >
          <span
            className={cn(
              "h-2 w-2 rounded-full border border-muted-foreground/50 transition-colors",
              activeId === id && "border-primary",
            )}
          />
          {activeId === id && (
            <motion.span
              layoutId="section-dot-active"
              className="absolute h-2 w-2 rounded-full bg-primary"
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            />
          )}
        </a>
      ))}
    </div>
  );
}
