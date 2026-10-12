"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

/**
 * Animation setup for the whole app. LazyMotion loads the small feature set on demand (components use `m.*`,
 * not `motion.*`, which would pull in everything). Anyone whose system asks for reduced motion gets none.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
