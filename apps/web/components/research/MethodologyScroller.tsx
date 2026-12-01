"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Badge } from "@/components/ui/Badge";
import { GradientMesh } from "@/components/ui/GradientMesh";
import { axes } from "@/lib/data/axes";
import { cn } from "@/lib/utils";
import type { Project } from "@/lib/data/types";
import { AxisDetailCard } from "./AxisDetailCard";

const axisImages: Record<string, string> = {
  "axis-mobility-qos": "/images/research/axis-mobility-qos.jpg",
  "axis-radio-planning": "/images/research/axis-radio-planning.jpg",
  "axis-telecom-services": "/images/research/axis-telecom-services.jpg",
  "axis-radio-interface": "/images/research/axis-radio-interface.jpg",
};

/** Most source photos are center-weighted; the cell tower shot needs its top (the antenna array) kept in frame. */
const axisImagePosition: Record<string, string> = {
  "axis-radio-planning": "object-top",
};

export function MethodologyScroller({ projects }: { projects: Project[] }) {
  const [activeSlug, setActiveSlug] = useState(axes[0].slug);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSlug(entry.target.id);
        });
      },
      { rootMargin: "-40% 0px -40% 0px" },
    );

    axes.forEach((axis) => {
      const el = document.getElementById(axis.slug);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const activeIndex = axes.findIndex((axis) => axis.slug === activeSlug);
  const activeAxis = axes[activeIndex] ?? axes[0];

  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-[1fr_1.4fr] md:gap-16">
      <div className="md:sticky md:top-28 md:self-start">
        <div className="relative min-h-[480px] overflow-hidden rounded-2xl border border-border bg-abyss-950 p-8 sm:min-h-[560px] md:min-h-[640px] md:p-10 lg:min-h-[720px]">
          <AnimatePresence>
            <motion.div
              key={activeAxis.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.7 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0"
            >
              <Image
                src={axisImages[activeAxis.id] ?? "/images/research/axis-mobility-qos.jpg"}
                alt=""
                fill
                sizes="(min-width: 768px) 40vw, 90vw"
                className={cn("object-cover", axisImagePosition[activeAxis.id] ?? "object-center")}
                priority
              />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-abyss-950 via-abyss-950/75 to-abyss-950/30" />
          <GradientMesh className="absolute inset-0" />
          <div className="relative flex h-full flex-col justify-end text-mist-50">
            <p className="font-mono text-label uppercase tracking-widest text-mist-400">
              Research Axis {String(Math.max(activeIndex, 0) + 1).padStart(2, "0")} / {String(axes.length).padStart(2, "0")}
            </p>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeAxis.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
              >
                <Badge variant={activeAxis.accent} className="mt-4">
                  {activeAxis.shortTitle}
                </Badge>
                <h2 className="mt-4 font-display text-heading-2">{activeAxis.title}</h2>
                <div
                  className={cn(
                    "mt-6 h-1.5 w-16 rounded-full",
                    activeAxis.accent === "lime" ? "bg-primary" : "bg-signal-400",
                  )}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div>
        {axes.map((axis) => (
          <AxisDetailCard
            key={axis.id}
            axis={axis}
            projects={projects.filter((project) => project.axisId === axis.id)}
          />
        ))}
      </div>
    </div>
  );
}
