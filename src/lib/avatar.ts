// Avatar choices: which styles exist and what a valid choice looks like. Light on purpose (no drawing code), so
// it is safe to import anywhere. The drawing lives in avatar-render.ts and is loaded only where it is needed.
// All five styles are CC0 (public domain), so the product can be sold. The API validates the same list
// (sourcer/avatars.py), so only these styles and plain letters-and-digits seeds are ever stored.
import { z } from "zod";

export const AVATAR_STYLES = [
  { id: "thumbs", label: "Thumbs" },
  { id: "lorelei", label: "Portrait" },
  { id: "notionists", label: "Sketch" },
  { id: "open-peeps", label: "Peeps" },
  { id: "shapes", label: "Shapes" },
] as const;

export type AvatarStyleId = (typeof AVATAR_STYLES)[number]["id"];

export const avatarSchema = z.object({
  style: z.enum(AVATAR_STYLES.map((s) => s.id) as [AvatarStyleId, ...AvatarStyleId[]]),
  seed: z.string().regex(/^[A-Za-z0-9]{1,24}$/, "Seed must be 1-24 letters or digits"),
});
export type AvatarChoice = z.infer<typeof avatarSchema>;

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** A fresh random seed, for the shuffle button. */
export function randomSeed(length = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
