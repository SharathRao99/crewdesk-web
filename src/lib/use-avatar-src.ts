"use client";

import { useEffect, useState } from "react";

/**
 * The picture for an avatar, drawn in the browser. The drawing code loads on demand (it is large), so this returns
 * undefined at first and the initials show until it is ready. For a list of people with one shared style, that is
 * a single small download.
 */
export function useAvatarSrc(style: string, seed: string): string | undefined {
  const [drawn, setDrawn] = useState<{ key: string; src: string }>();
  const key = `${style}:${seed}`;
  useEffect(() => {
    let current = true;
    import("@/lib/avatar-render")
      .then((m) => m.avatarSrc(style, seed))
      .then((src) => current && setDrawn({ key, src }))
      .catch(() => {}); // initials stay
    return () => { current = false; };
  }, [style, seed, key]);
  return drawn?.key === key ? drawn.src : undefined;
}
