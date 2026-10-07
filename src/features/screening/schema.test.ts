import { describe, expect, it } from "vitest";

import { answersSchema } from "./schema";

const good = { current_ctc: "12.5", expected_ctc: "16", notice: "30", comment: "", consent: true, website: "" };
const issues = (v: object) => (answersSchema.safeParse(v).error?.issues ?? []).map((i) => `${i.path.join(".")}: ${i.message}`);

describe("screening answers", () => {
  it("accepts a normal submission", () => {
    expect(answersSchema.safeParse(good).success).toBe(true);
  });

  it.each(["12", "12.5", "0", "99.99", "500", " 7 "])("accepts the amount %j", (v) => {
    expect(answersSchema.safeParse({ ...good, expected_ctc: v }).success).toBe(true);
  });

  it.each(["", "abc", "-5", "12,5", "1e3", "12.555", "501", "1000", "₹12", "12 lpa"])("rejects the amount %j", (v) => {
    expect(issues({ ...good, expected_ctc: v })).not.toEqual([]);
  });

  it("requires a notice period and consent", () => {
    expect(issues({ ...good, notice: "" })).toEqual(["notice: Choose your notice period"]);
    expect(issues({ ...good, consent: false })).toEqual(["consent: Please tick the box to agree"]);
  });

  it("limits the comment", () => {
    expect(answersSchema.safeParse({ ...good, comment: "x".repeat(500) }).success).toBe(true);
    expect(issues({ ...good, comment: "x".repeat(501) })).toHaveLength(1);
  });
});
