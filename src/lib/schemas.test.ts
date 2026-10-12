import { describe, expect, it } from "vitest";

import { email, isoDate, linkToken, newPassword, objectId, requiredText } from "@/lib/schemas";

describe("shared schemas", () => {
  it("normalises and checks emails", () => {
    expect(email.parse("  Boss@Acme.COM ")).toBe("boss@acme.com");
    for (const bad of ["", "a", "a@b", "@b.co", "x".repeat(250) + "@b.co"]) expect(email.safeParse(bad).success).toBe(false);
  });
  it("accepts only real calendar dates", () => {
    expect(isoDate.safeParse("2026-02-28").success).toBe(true);
    for (const bad of ["2026-02-30", "2026-13-01", "26-01-01", "2026-1-1", "", "2026-01-01T00:00"]) expect(isoDate.safeParse(bad).success).toBe(false);
  });
  it("checks ids, tokens and passwords", () => {
    expect(objectId.safeParse("a".repeat(24)).success).toBe(true);
    expect(objectId.safeParse("g".repeat(24)).success).toBe(false);
    expect(linkToken.safeParse("a".repeat(43)).success).toBe(true);
    expect(linkToken.safeParse("short").success).toBe(false);
    expect(linkToken.safeParse("a".repeat(40) + "/../").success).toBe(false);
    expect(newPassword.safeParse("123456789").success).toBe(false);
    expect(newPassword.safeParse("x".repeat(300)).success).toBe(false);
  });
  it("trims required text and reports the label", () => {
    expect(requiredText(5, "Name").safeParse("   ").error?.issues[0].message).toBe("Name is required");
    expect(requiredText(5).parse("  hi ")).toBe("hi");
    expect(requiredText(3).safeParse("abcd").success).toBe(false);
  });
});
