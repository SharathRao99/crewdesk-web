import { describe, expect, it } from "vitest";

import {
  adjustmentFormSchema, monthSchema, noticeRequestSchema, rejectSchema, requestFormSchema, shiftMonth, thisMonth, wfhRecordSchema, wfhRequestSchema, daysText, dayNum, holidayFormSchema, leaveFormSchema, leaveListQuery, leaveTypeFormSchema, noticeAdjustSchema,
  parseLeaveListParams, policyFormSchema, probationExtendSchema,
} from "./leave-schema";

const id = "a".repeat(24);
const leave = { employee_id: id, type_id: id, start_date: "2026-03-02", end_date: "", day_part: "full" as const, reason: "", note: "", approved_by_id: "", allow_over_balance: false };

describe("leave form", () => {
  it("accepts one day, or a range", () => {
    expect(leaveFormSchema.safeParse(leave).success).toBe(true);
    expect(leaveFormSchema.safeParse({ ...leave, end_date: "2026-03-06" }).success).toBe(true);
  });
  it.each([
    [{ employee_id: "" }, "Choose an employee"],
    [{ type_id: "" }, "Choose a leave type"],
    [{ start_date: "" }, "Choose the first day"],
    [{ start_date: "2026-02-30" }, "real date"],
    [{ end_date: "2026-03-01" }, "cannot be before"],
    [{ day_part: "first_half", end_date: "2026-03-04" }, "single date"],
    [{ reason: "x".repeat(301) }, "300"],
    [{ note: "x".repeat(501) }, "500"],
  ])("rejects %j", (bad, message) => {
    const r = leaveFormSchema.safeParse({ ...leave, ...bad });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message).join(" ")).toContain(message);
  });
  it("allows a half day on a single date, with or without a last day", () => {
    expect(leaveFormSchema.safeParse({ ...leave, day_part: "second_half" }).success).toBe(true);
    expect(leaveFormSchema.safeParse({ ...leave, day_part: "second_half", end_date: "2026-03-02" }).success).toBe(true);
  });
});

describe("company rules form", () => {
  const ok = { year_start_month: "4", weekend_days: [5, 6], probation_months: "6", notice: { amount: "2", unit: "months" as const }, probation_notice: { amount: "7", unit: "days" as const }, prorate_new_joiners: false, manager_approval: true, wfh_enabled: true, wfh_monthly_limit: "0" };
  it("accepts good values", () => expect(policyFormSchema.safeParse(ok).success).toBe(true));
  it.each([
    { year_start_month: "13" },
    { weekend_days: [1, 2, 3, 4] },
    { probation_months: "25" },
    { probation_months: "abc" },
    { notice: { amount: "-1", unit: "days" } },
    { notice: { amount: "2", unit: "weeks" } },
  ])("rejects %j", (bad) => expect(policyFormSchema.safeParse({ ...ok, ...bad }).success).toBe(false));
});

describe("leave types, holidays, adjustments, probation and notice", () => {
  it("checks a leave type", () => {
    const ok = { code: "pl", name: "Planned", days_per_year: "18", carry_forward_max: "0", paid: true, counts_weekends: false };
    expect(leaveTypeFormSchema.parse(ok).code).toBe("PL"); // codes are upper-cased
    expect(leaveTypeFormSchema.safeParse({ ...ok, days_per_year: "" }).success).toBe(true); // no limit
    for (const bad of [{ code: "a" }, { code: "has space" }, { name: "" }, { days_per_year: "1.3" }, { days_per_year: "400" }, { carry_forward_max: "-1" }]) {
      expect(leaveTypeFormSchema.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });
  it("checks a holiday", () => {
    expect(holidayFormSchema.safeParse({ date: "2026-12-25", name: "Christmas" }).success).toBe(true);
    for (const bad of [{ date: "" }, { date: "2026-02-30" }, { name: "" }, { name: "x".repeat(81) }]) expect(holidayFormSchema.safeParse({ date: "2026-12-25", name: "x", ...bad }).success).toBe(false);
  });
  it("checks an adjustment", () => {
    const ok = { type_id: id, year: "2026", days: "-1.5", reason: "Correction" };
    expect(adjustmentFormSchema.safeParse(ok).success).toBe(true);
    for (const bad of [{ days: "0" }, { days: "1.3" }, { days: "200" }, { reason: "" }, { year: "26" }, { type_id: "x" }]) expect(adjustmentFormSchema.safeParse({ ...ok, ...bad }).success).toBe(false);
  });
  it("asks for a reason when probation or notice change", () => {
    expect(probationExtendSchema.safeParse({ new_end_date: "2027-01-01", reason: "ab" }).success).toBe(false);
    expect(probationExtendSchema.safeParse({ new_end_date: "2027-01-01", reason: "Needs more time" }).success).toBe(true);
    expect(noticeAdjustSchema.safeParse({ last_working_day: "2026-11-01", reason: "Handover", requested_by: "boss" }).success).toBe(false);
    expect(noticeAdjustSchema.safeParse({ last_working_day: "2026-11-01", reason: "Handover", requested_by: "employee" }).success).toBe(true);
  });
});

describe("requests", () => {
  const ok = { type_id: "a".repeat(24), start_date: "2026-03-02", end_date: "", day_part: "full" as const, reason: "" };
  it("checks an employee's leave request like HR's leave form", () => {
    expect(requestFormSchema.safeParse(ok).success).toBe(true);
    for (const bad of [{ type_id: "" }, { start_date: "" }, { start_date: "2026-02-30" }, { end_date: "2026-03-01" }, { day_part: "first_half", end_date: "2026-03-04" }, { reason: "x".repeat(301) }]) {
      expect(requestFormSchema.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });
  it("makes a rejection explain itself, and a last-day change say why", () => {
    expect(rejectSchema.safeParse({ note: "" }).success).toBe(false);
    expect(rejectSchema.safeParse({ note: "ab" }).success).toBe(false);
    expect(rejectSchema.safeParse({ note: "Release week" }).success).toBe(true);
    expect(noticeRequestSchema.safeParse({ last_working_day: "2026-12-01", reason: "ab" }).success).toBe(false);
    expect(noticeRequestSchema.safeParse({ last_working_day: "2026-12-01", reason: "Handover" }).success).toBe(true);
  });
});

describe("work from home", () => {
  const ok = { start_date: "2027-03-01", end_date: "", day_part: "full" as const, reason: "" };
  it("checks a request like a leave request, without a leave type", () => {
    expect(wfhRequestSchema.safeParse(ok).success).toBe(true);
    for (const bad of [{ start_date: "" }, { start_date: "2027-02-30" }, { end_date: "2027-02-01" }, { day_part: "first_half", end_date: "2027-03-03" }, { reason: "x".repeat(301) }]) {
      expect(wfhRequestSchema.safeParse({ ...ok, ...bad }).success, JSON.stringify(bad)).toBe(false);
    }
  });
  it("checks HR's direct record, which needs an employee", () => {
    const rec = { ...ok, employee_id: "a".repeat(24), note: "", approved_by_id: "", allow_over_limit: false };
    expect(wfhRecordSchema.safeParse(rec).success).toBe(true);
    expect(wfhRecordSchema.safeParse({ ...rec, employee_id: "" }).success).toBe(false);
    expect(wfhRecordSchema.safeParse({ ...rec, note: "x".repeat(501) }).success).toBe(false);
  });
  it("reads and moves months", () => {
    expect(monthSchema.safeParse("2027-03").success).toBe(true);
    for (const bad of ["2027-13", "2027-3", "March", "27-03", ""]) expect(monthSchema.safeParse(bad).success, bad).toBe(false);
    expect(shiftMonth("2027-03", 1)).toBe("2027-04");
    expect(shiftMonth("2027-12", 1)).toBe("2028-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(thisMonth()).toMatch(/^\d{4}-\d{2}$/);
  });
});

describe("leave list parameters from the URL", () => {
  it("defaults, ignores garbage, and builds the API query", () => {
    expect(parseLeaveListParams({})).toEqual({ employee_id: "", type_id: "", status: "", date_from: "", date_to: "", page: 1 });
    const p = parseLeaveListParams({ employee_id: id, status: "cancelled", date_from: "nope", page: "3", type_id: "../x" });
    expect(p).toMatchObject({ employee_id: id, status: "cancelled", date_from: "", page: 3, type_id: "" });
    expect(leaveListQuery(p)).toMatchObject({ page_size: 25, status: "cancelled" });
  });
});

describe("day text", () => {
  it("prints whole and half days", () => {
    expect(daysText(1)).toBe("1 day");
    expect(daysText(2.5)).toBe("2.5 days");
    expect(dayNum(0.5)).toBe("0.5");
    expect(dayNum(null)).toBe("-");
  });
});
