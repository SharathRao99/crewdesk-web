"use client";

import { animate } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * A number that counts to its new value when it changes (for example when you switch leave year). It does nothing on
 * first show, so the server-rendered number is simply there, and it does not animate for people who ask for reduced motion.
 */
export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    const el = ref.current;
    if (!el || from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const controls = animate(from, value, {
      duration: 0.6, ease: "easeOut",
      onUpdate: (v) => { el.textContent = format(Math.round(v * 2) / 2); }, // whole and half days
      onComplete: () => { el.textContent = format(value); },
    });
    return () => controls.stop();
  }, [value, format]);
  return <span ref={ref} className="tabular-nums">{format(value)}</span>;
}
