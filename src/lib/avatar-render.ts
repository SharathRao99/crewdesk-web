// Draws avatars from a style and a seed: no network, no uploaded files. Each style is a separate chunk that loads
// only when that style is drawn (two of them are over 100 KB), so nothing here weighs on ordinary pages.
// Servers draw people's avatars into the page; the browser loads this only inside the avatar picker.
import { createAvatar } from "@dicebear/core";

import type { AvatarStyleId } from "@/lib/avatar";

const STYLES: Record<AvatarStyleId, () => Promise<unknown>> = {
  thumbs: () => import("@dicebear/thumbs"),
  lorelei: () => import("@dicebear/lorelei"),
  notionists: () => import("@dicebear/notionists"),
  "open-peeps": () => import("@dicebear/open-peeps"),
  shapes: () => import("@dicebear/shapes"),
};

const cache = new Map<string, string>();

/** The avatar as a data: URI for an <img>. An image (not inline SVG), so nothing inside it can run. */
export async function avatarSrc(style: string, seed: string): Promise<string> {
  const id = (style in STYLES ? style : "thumbs") as AvatarStyleId;
  const key = `${id}:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const definition = await STYLES[id]();
  const uri = createAvatar(definition as never, { seed, size: 96 }).toDataUri(); // each style has its own option types; only seed and size are used
  if (cache.size > 300) cache.clear();
  cache.set(key, uri);
  return uri;
}
