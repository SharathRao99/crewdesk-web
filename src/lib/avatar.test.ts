import { describe, expect, it } from "vitest";

import { AVATAR_STYLES, avatarSchema, randomSeed } from "@/lib/avatar";
import { avatarSrc } from "@/lib/avatar-render";

describe("avatars", () => {
  it("draws every style as an image data URI, the same way each time", async () => {
    for (const s of AVATAR_STYLES) {
      const a = await avatarSrc(s.id, "abc123");
      expect(a.startsWith("data:image/svg+xml")).toBe(true);
      expect(await avatarSrc(s.id, "abc123")).toBe(a);
      expect(await avatarSrc(s.id, "other")).not.toBe(a);
    }
  });
  it("falls back to the first style for an unknown one instead of throwing", async () => {
    expect(await avatarSrc("nope", "x")).toBe(await avatarSrc("thumbs", "x"));
  });
  it("accepts only listed styles and plain seeds (mirrors the API)", () => {
    expect(avatarSchema.safeParse({ style: "lorelei", seed: "abc123XYZ" }).success).toBe(true);
    for (const bad of [{ style: "x", seed: "a" }, { style: "thumbs", seed: "" }, { style: "thumbs", seed: "a b" }, { style: "thumbs", seed: "<script>" }, { style: "thumbs", seed: "x".repeat(25) }]) {
      expect(avatarSchema.safeParse(bad).success).toBe(false);
    }
  });
  it("makes valid, different random seeds", () => {
    const a = randomSeed();
    expect(avatarSchema.safeParse({ style: "thumbs", seed: a }).success).toBe(true);
    expect(randomSeed()).not.toBe(a);
  });
});
