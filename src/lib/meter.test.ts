import { describe, expect, it } from "vitest";

import { clamp01, toneForRemaining, toneForUsage } from "@/lib/meter";

describe("meter tones", () => {
  it("leave: calm, then amber at a quarter left, red when overdrawn", () => {
    expect(toneForRemaining(18, 18)).toBe("good");
    expect(toneForRemaining(5, 18)).toBe("good"); // 28% left
    expect(toneForRemaining(4.5, 18)).toBe("warn"); // exactly a quarter
    expect(toneForRemaining(0, 18)).toBe("warn"); // none left is a warning, not an error
    expect(toneForRemaining(-2, 18)).toBe("over");
    expect(toneForRemaining(3, 0)).toBe("good"); // nothing to measure against
  });
  it("usage against a limit: amber from three quarters, red past it", () => {
    expect(toneForUsage(2, 8)).toBe("good");
    expect(toneForUsage(6, 8)).toBe("warn");
    expect(toneForUsage(8, 8)).toBe("warn"); // at the limit is allowed
    expect(toneForUsage(9, 8)).toBe("over");
    expect(toneForUsage(30, 0)).toBe("good"); // no limit
  });
  it("keeps a fill between empty and full, whatever it is given", () => {
    expect([clamp01(-1), clamp01(0.4), clamp01(3), clamp01(NaN)]).toEqual([0, 0.4, 1, 0]);
  });
});
