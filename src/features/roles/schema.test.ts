import { describe, expect, it } from "vitest";

import { describeRole, runTimeHint } from "./describe";
import { EMPTY_ROLE, fromDefinition, roleSchema, toPayload, type RoleValues } from "./schema";

const good: RoleValues = { ...EMPTY_ROLE, name: "laravel-dev-pune", languages: ["PHP"], keywords: ["laravel"], locations: ["Pune", "Mumbai"], exclude_locations: ["Pakistan"] };
const problems = (v: Partial<RoleValues>) => (roleSchema.safeParse({ ...good, ...v }).error?.issues ?? []).map((i) => `${i.path.join(".")}: ${i.message}`);

describe("role form", () => {
  it("accepts a sensible role", () => expect(problems({})).toEqual([]));

  it.each(["", "ab", "Laravel Dev", "UPPER", "has_underscore", "a/b", "-lead", "trail-"])("rejects the name %j", (name) => {
    expect(problems({ name }).length).toBeGreaterThan(0);
  });

  it("needs a language and a place", () => {
    expect(problems({ languages: [] })).toEqual(["languages: Add at least one language"]);
    expect(problems({ locations: [] })).toEqual(["locations: Add at least one place"]);
  });

  it("keeps experience in order and numbers whole", () => {
    expect(problems({ min_years: "7", max_years: "3" })).toEqual(["max_years: The maximum cannot be below the minimum"]);
    expect(problems({ min_years: "two" }).length).toBeGreaterThan(0);
    expect(problems({ share_percent: "150" }).length).toBeGreaterThan(0);
  });

  it("checks the budget as a set", () => {
    expect(problems({ budget_max: "15", budget_stretch: "18", budget_min: "8" })).toEqual([]);
    expect(problems({ budget_max: "15", budget_stretch: "10" })).toEqual(["budget_stretch: The stretch limit must be at or above the most you can pay"]);
    expect(problems({ budget_max: "10", budget_min: "12" })).toEqual(["budget_min: The lowest amount cannot be above the most you can pay"]);
    expect(problems({ budget_stretch: "18" })[0]).toContain("budget_max");
  });

  it("wants both manifest fields or neither", () => {
    expect(problems({ manifest_file: "composer.json" })[0]).toContain("manifest_file");
    expect(problems({ manifest_file: "composer.json", manifest_contains: ["laravel/framework"] })).toEqual([]);
  });
});

describe("converting", () => {
  it("turns text fields into the API's numbers", () => {
    const p = toPayload({ ...good, share_percent: "40", budget_max: "15", budget_stretch: "18" });
    expect(p).toMatchObject({ name: "laravel-dev-pune", min_years: 2, max_years: 6, min_language_share: 0.4, role_title: null, manifest_file: null, budget: { min: null, max: 15, stretch_max: 18 } });
    expect(toPayload(good).budget).toBeNull();
  });

  it("carries the preferred places both ways", () => {
    const payload = toPayload({ ...good, preferred_locations: ["Bengaluru", "Bangalore"] });
    expect(payload.preferred_locations).toEqual(["Bengaluru", "Bangalore"]);
    expect(fromDefinition({ ...payload, candidates: 0 } as never).preferred_locations).toEqual(["Bengaluru", "Bangalore"]);
    expect(problems({ preferred_locations: Array.from({ length: 11 }, (_, i) => `p${i}`) })).toEqual(["preferred_locations: Ten places at most"]);
  });

  it("round-trips a saved role", () => {
    const saved = { ...toPayload({ ...good, share_percent: "35", budget_max: "20" }), candidates: 0 } as never;
    const back = fromDefinition(saved);
    expect(back.share_percent).toBe("35");
    expect(back.budget_max).toBe("20");
    expect(back.languages).toEqual(["PHP"]);
  });
});

describe("plain-language summary", () => {
  it("describes the rules", () => {
    const text = describeRole({ ...good, share_percent: "40", min_keyword_repos: "2", budget_max: "15", budget_stretch: "18" }).join(" ");
    expect(text).toContain("in Pune or Mumbai, but not Pakistan");
    expect(text).toContain("PHP makes up at least 40% of their own repos");
    expect(text).toContain("2 or more of their repos mention laravel");
    expect(text).toContain("about 2 to 6 years");
    expect(text).toContain("up to 15 lakh a year, stretch to 18");
  });

  it("says which places are listed first, and that nobody is left out", () => {
    const text = describeRole({ ...good, preferred_locations: ["Bengaluru", "Bangalore"] }).join(" ");
    expect(text).toContain("People in Bengaluru or Bangalore are listed first. Nobody is left out");
    expect(describeRole(good).join(" ")).not.toContain("listed first");
  });

  it("copes with an empty form", () => {
    const text = describeRole(EMPTY_ROLE).join(" ");
    expect(text).toContain("the places you choose");
    expect(text).not.toContain("salary form");
  });

  it("gives a run-time guide that grows with places and depth", () => {
    const a = runTimeHint(good, 1);
    const b = runTimeHint(good, 4);
    expect(a).toContain("searches");
    expect(Number(a.match(/^(\d+)/)![1])).toBeLessThan(Number(b.match(/^(\d+)/)![1]));
  });
});
