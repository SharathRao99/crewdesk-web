import type { CSSProperties } from "react";

/**
 * Items of a list easing in one after another. Plain CSS (so a server-rendered list is never hidden while it waits for
 * JavaScript), capped so a long page does not take seconds to appear, and off for people who ask for reduced motion.
 */
export const REVEAL = "animate-in fade-in-0 slide-in-from-bottom-2 fill-mode-backwards duration-500 motion-reduce:animate-none";

export const stagger = (index: number): CSSProperties => ({ animationDelay: `${Math.min(index, 10) * 45}ms` });
