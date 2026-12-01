import type { Transition, Variants } from "framer-motion";

/** Shared easing curve — used everywhere so the whole site feels like one system. */
export const EASE = [0.16, 1, 0.3, 1] as const;

export const transition = {
  base: { duration: 0.6, ease: EASE } satisfies Transition,
  fast: { duration: 0.35, ease: EASE } satisfies Transition,
  slow: { duration: 0.9, ease: EASE } satisfies Transition,
  spring: { type: "spring", stiffness: 260, damping: 22 } satisfies Transition,
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: transition.base },
};

export const fadeDown: Variants = {
  hidden: { opacity: 0, y: -28 },
  show: { opacity: 1, y: 0, transition: transition.base },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: transition.base },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.94 },
  show: { opacity: 1, scale: 1, transition: transition.base },
};

export const slideInLeft: Variants = {
  hidden: { opacity: 0, x: -32 },
  show: { opacity: 1, x: 0, transition: transition.base },
};

export const slideInRight: Variants = {
  hidden: { opacity: 0, x: 32 },
  show: { opacity: 1, x: 0, transition: transition.base },
};

/** Wrap around a list container; children should use a matching item variant (e.g. fadeUp). */
export function staggerContainer(staggerChildren = 0.1, delayChildren = 0): Variants {
  return {
    hidden: {},
    show: {
      transition: { staggerChildren, delayChildren },
    },
  };
}

export const viewportOnce = { once: true, margin: "-100px" } as const;
export const viewportOnceSmall = { once: true, margin: "-50px" } as const;
