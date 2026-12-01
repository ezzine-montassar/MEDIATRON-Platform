"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import type { Variants } from "framer-motion";
import { fadeUp, viewportOnce } from "@/lib/motion";

interface RevealProps {
  children: React.ReactNode;
  variants?: Variants;
  delay?: number;
  className?: string;
  as?: "div" | "span" | "li";
  once?: boolean;
  margin?: string;
  id?: string;
}

/**
 * Wraps children in a scroll-triggered reveal so every section shares one
 * consistent animation recipe instead of hand-rolling useRef+useInView per component.
 */
export function Reveal({
  children,
  variants = fadeUp,
  delay = 0,
  className,
  as = "div",
  once = viewportOnce.once,
  margin = viewportOnce.margin,
  id,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once, margin: margin as `${number}px` });

  const MotionTag = motion[as];

  return (
    <MotionTag
      ref={ref as React.RefObject<HTMLDivElement & HTMLSpanElement & HTMLLIElement>}
      id={id}
      className={className}
      initial="hidden"
      animate={isInView ? "show" : "hidden"}
      variants={variants}
      transition={delay ? { delay } : undefined}
    >
      {children}
    </MotionTag>
  );
}
