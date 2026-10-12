import { describe, expect, it } from "vitest";

import { MODULES, homeFor, moduleOfPath, modulesFor } from "@/modules/registry";

describe("module registry", () => {
  it("lists only known modules the user has, in launcher order", () => {
    expect(modulesFor(["people", "hiring", "ghost"]).map((m) => m.id)).toEqual(["hiring", "people"]);
    expect(modulesFor([])).toEqual([]);
  });
  it("finds the module of a path without confusing look-alike prefixes", () => {
    expect(moduleOfPath("/hiring/roles/new")?.id).toBe("hiring");
    expect(moduleOfPath("/hiring")?.id).toBe("hiring");
    expect(moduleOfPath("/hiringx")).toBeNull();
    expect(moduleOfPath("/")).toBeNull();
    expect(moduleOfPath("/change-password")).toBeNull();
  });
  it("sends a single-module user straight in, others to the launcher", () => {
    expect(homeFor(["hiring"])).toBe("/hiring/candidates");
    // People is "soon", so it does not count: someone with both modules still lands straight in Hiring.
    expect(homeFor(["hiring", "people"])).toBe("/hiring/candidates");
    expect(homeFor(["people"])).toBe("/");
    expect(homeFor([])).toBe("/");
  });
  it("keeps every nav link under its module's base path", () => {
    for (const m of Object.values(MODULES)) for (const item of m.nav) expect(item.href.startsWith(m.basePath)).toBe(true);
  });
});
