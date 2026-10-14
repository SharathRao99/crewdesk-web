import { describe, expect, it } from "vitest";

import { MODULES, TEAM_REQUESTS, TEAM_WFH, canSwitchApps, homeFor, moduleOfPath, modulesFor, navFor } from "@/modules/registry";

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
  it("sends a single-module user straight in, others to the Apps screen", () => {
    expect(homeFor(["hiring"])).toBe("/hiring/candidates");
    expect(homeFor(["people"])).toBe("/people/employees");
    expect(homeFor(["hiring", "people"])).toBe("/");
    expect(homeFor([])).toBe("/");
  });
  it("gives employees their own menu and landing page", () => {
    expect(navFor(MODULES.people, "employee").map((i) => i.href)).toEqual(["/people/me", "/people/me/requests", "/people/me/wfh", "/people/me/leave", "/people/me/holidays"]);
    expect(navFor(MODULES.people, "employee", true).slice(-2)).toEqual([TEAM_REQUESTS, TEAM_WFH]); // a manager who may decide also sees their team's requests and work from home
    expect(navFor(MODULES.people, "admin").map((i) => i.href)).toContain("/people/requests");
    expect(navFor(MODULES.hiring, "employee", true)).toBe(MODULES.hiring.nav);
    expect(navFor(MODULES.people, "admin").map((i) => i.href)).toContain("/people/employees");
    expect(navFor(MODULES.hiring, "employee")).toBe(MODULES.hiring.nav); // no menu of their own: the full one (the API refuses them anyway)
    expect(homeFor(["people"], "employee")).toBe("/people/me");
    expect(homeFor(["people"], "admin")).toBe("/people/employees");
  });
  it("only offers All apps when there is another app to go to", () => {
    expect(canSwitchApps(["hiring", "people"])).toBe(true);
    expect(canSwitchApps(["people"])).toBe(false);
    expect(canSwitchApps(["hiring"])).toBe(false);
    expect(canSwitchApps([])).toBe(false);
    expect(canSwitchApps(["people", "ghost"])).toBe(false); // an id this build does not know is not an app
  });
  it("keeps every nav link under its module's base path", () => {
    for (const m of Object.values(MODULES)) for (const item of [...m.nav, ...(m.selfNav ?? [])]) expect(item.href.startsWith(m.basePath)).toBe(true);
  });
});
