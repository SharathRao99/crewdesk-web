import { describe, expect, it } from "vitest";

import { actions, isActive, percent, steps } from "./progress";

const job = (o: object) => ({ status: "running", phase: "processing", total: 100, cursor: 0, contacts_total: 0, contacts_done: 0, control: null, ...o }) as never;

describe("progress", () => {
  it("cannot say how far along while still searching", () => {
    expect(percent(job({ phase: "waiting", total: 0 }))).toBeNull();
    expect(percent(job({ phase: "discovering", total: 0 }))).toBeNull();
  });

  it("counts checking people as most of the work", () => {
    expect(percent(job({ cursor: 0 }))).toBe(0);
    expect(percent(job({ cursor: 50 }))).toBe(45);
    expect(percent(job({ cursor: 100, phase: "contacts", contacts_total: 10, contacts_done: 5 }))).toBe(95);
    expect(percent(job({ status: "done", phase: "finished" }))).toBe(100);
  });

  it("never goes past 100", () => expect(percent(job({ cursor: 500 }))).toBeLessThanOrEqual(100));

  it("shows the stage", () => {
    expect(steps(job({ phase: "processing" })).map((s) => s.state)).toEqual(["done", "active", "waiting", "waiting"]);
    expect(steps(job({ status: "done", phase: "finished" })).every((s) => s.state === "done")).toBe(true);
    expect(steps(job({ phase: "waiting", status: "queued" })).every((s) => s.state === "waiting")).toBe(true);
  });

  it("offers only what makes sense", () => {
    expect(actions(job({ status: "running" }))).toEqual(["pause", "cancel"]);
    expect(actions(job({ status: "paused" }))).toEqual(["resume", "cancel"]);
    expect(actions(job({ status: "failed" }))).toEqual(["resume", "cancel"]);
    expect(actions(job({ status: "done" }))).toEqual([]);
    expect(actions(job({ status: "running", control: "pause" }))).toEqual([]); // already asked
    expect(isActive(job({ status: "paused" }))).toBe(true);
    expect(isActive(job({ status: "failed" }))).toBe(false);
  });
});
