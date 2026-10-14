import { z } from "zod";

import { isoDate, objectId, requiredText, text } from "@/lib/schemas";

// The same limits the API enforces (sourcer/people); the API remains the authority.

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const DAY_PARTS = [{ value: "full", label: "Full day" }, { value: "first_half", label: "First half" }, { value: "second_half", label: "Second half" }] as const;

/** Whole-number text, in range. */
const whole = (min: number, max: number, label: string) =>
  z.string().trim().regex(/^\d{1,3}$/, `${label}: enter a whole number`).refine((v) => Number(v) >= min && Number(v) <= max, `${label} must be between ${min} and ${max}`);

/** Days in steps of half a day: "18", "4.5". Empty is allowed only where the caller says so. */
const halfDays = (label: string, max: number) =>
  z.string().trim().regex(/^\d{1,3}(\.5)?$/, `${label}: use whole or half days, like 18 or 4.5`).refine((v) => Number(v) <= max, `${label} can be at most ${max}`);

const period = z.object({ amount: whole(0, 365, "Amount"), unit: z.enum(["months", "days"]) });

// ----- company rules -----

export const policyFormSchema = z.object({
  year_start_month: z.string().regex(/^(1[0-2]|[1-9])$/, "Choose a month"),
  weekend_days: z.array(z.number().int().min(0).max(6)).max(3, "A company needs at least four working days a week"),
  probation_months: whole(0, 24, "Probation"),
  notice: period,
  probation_notice: period,
  prorate_new_joiners: z.boolean(),
  manager_approval: z.boolean(),
  wfh_enabled: z.boolean(),
  wfh_monthly_limit: whole(0, 31, "Limit"), // 0 = no limit
});
export type PolicyFormValues = z.infer<typeof policyFormSchema>;

// ----- leave types -----

export const leaveTypeFormSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,8}$/, "2 to 8 letters or digits, like PL"),
  name: requiredText(60, "Name"),
  days_per_year: z.union([z.literal(""), halfDays("Days per year", 366)]), // empty = no limit
  carry_forward_max: halfDays("Carry forward", 366),
  paid: z.boolean(),
  counts_weekends: z.boolean(),
});
export type LeaveTypeFormValues = z.infer<typeof leaveTypeFormSchema>;

// ----- holidays -----

export const holidayFormSchema = z.object({
  date: z.string().min(1, "Choose the date").pipe(isoDate),
  name: requiredText(80, "Name"),
});
export type HolidayFormValues = z.infer<typeof holidayFormSchema>;

// ----- leave records -----

export const leaveFormSchema = z
  .object({
    employee_id: objectId.or(z.literal("")).refine((v) => v !== "", "Choose an employee"),
    type_id: objectId.or(z.literal("")).refine((v) => v !== "", "Choose a leave type"),
    start_date: z.string().min(1, "Choose the first day").pipe(isoDate),
    end_date: z.union([z.literal(""), isoDate]),
    day_part: z.enum(["full", "first_half", "second_half"]),
    reason: text(300),
    note: text(500),
    approved_by_id: z.string(),
    allow_over_balance: z.boolean(),
  })
  .refine((v) => v.end_date === "" || v.end_date >= v.start_date, { path: ["end_date"], message: "The last day cannot be before the first day" })
  .refine((v) => v.day_part === "full" || v.end_date === "" || v.end_date === v.start_date, { path: ["day_part"], message: "A half day is for a single date" });
export type LeaveFormValues = z.infer<typeof leaveFormSchema>;

export const leaveEditSchema = z.object({ reason: text(300), note: text(500), approved_by_id: z.string() });

export const adjustmentFormSchema = z.object({
  type_id: objectId,
  year: z.string().regex(/^\d{4}$/, "Enter a year like 2026"),
  days: z.string().trim().regex(/^-?\d{1,3}(\.5)?$/, "Use whole or half days, like 2 or -1.5").refine((v) => Number(v) !== 0 && Math.abs(Number(v)) <= 100, "Enter days between -100 and 100, not zero"),
  reason: requiredText(200, "Reason"),
});

// ----- requests -----

export const requestFormSchema = z
  .object({
    type_id: objectId.or(z.literal("")).refine((v) => v !== "", "Choose a leave type"),
    start_date: z.string().min(1, "Choose the first day").pipe(isoDate),
    end_date: z.union([z.literal(""), isoDate]),
    day_part: z.enum(["full", "first_half", "second_half"]),
    reason: text(300),
  })
  .refine((v) => v.end_date === "" || v.end_date >= v.start_date, { path: ["end_date"], message: "The last day cannot be before the first day" })
  .refine((v) => v.day_part === "full" || v.end_date === "" || v.end_date === v.start_date, { path: ["day_part"], message: "A half day is for a single date" });
export type RequestFormValues = z.infer<typeof requestFormSchema>;

export const rejectSchema = z.object({ note: z.string().trim().min(3, "Give a reason, in a few words: the employee will read it").max(300, "Keep it under 300 characters") });
export const approveSchema = z.object({ note: text(300) });
export const noticeRequestSchema = z.object({ last_working_day: z.string().min(1, "Choose the date").pipe(isoDate), reason: z.string().trim().min(3, "Say why, in a few words").max(300, "Keep it under 300 characters") });

// ----- work from home -----

export const wfhRequestSchema = z
  .object({
    start_date: z.string().min(1, "Choose the first day").pipe(isoDate),
    end_date: z.union([z.literal(""), isoDate]),
    day_part: z.enum(["full", "first_half", "second_half"]),
    reason: text(300),
  })
  .refine((v) => v.end_date === "" || v.end_date >= v.start_date, { path: ["end_date"], message: "The last day cannot be before the first day" })
  .refine((v) => v.day_part === "full" || v.end_date === "" || v.end_date === v.start_date, { path: ["day_part"], message: "A half day is for a single date" });
export type WfhRequestValues = z.infer<typeof wfhRequestSchema>;

/** HR records work from home for someone directly. */
export const wfhRecordSchema = z
  .object({
    employee_id: objectId.or(z.literal("")).refine((v) => v !== "", "Choose an employee"),
    start_date: z.string().min(1, "Choose the first day").pipe(isoDate),
    end_date: z.union([z.literal(""), isoDate]),
    day_part: z.enum(["full", "first_half", "second_half"]),
    reason: text(300),
    note: text(500),
    approved_by_id: z.string(),
    allow_over_limit: z.boolean(),
  })
  .refine((v) => v.end_date === "" || v.end_date >= v.start_date, { path: ["end_date"], message: "The last day cannot be before the first day" })
  .refine((v) => v.day_part === "full" || v.end_date === "" || v.end_date === v.start_date, { path: ["day_part"], message: "A half day is for a single date" });
export type WfhRecordValues = z.infer<typeof wfhRecordSchema>;

/** A month as the API writes it: 2026-10. */
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must look like 2026-10");
export const thisMonth = () => new Date().toISOString().slice(0, 7);

/** The month before or after a given one. */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

// ----- probation and notice -----

const reason = z.string().trim().min(3, "Say why, in a few words").max(300, "Keep it under 300 characters");
export const probationExtendSchema = z.object({ new_end_date: z.string().min(1, "Choose the new end date").pipe(isoDate), reason });
export const confirmSchema = z.object({ confirmed_on: z.union([z.literal(""), isoDate]) });
export const noticeGiveSchema = z.object({ given_on: z.string().min(1, "Choose the date").pipe(isoDate), note: text(300) });
export const noticeAdjustSchema = z.object({ last_working_day: z.string().min(1, "Choose the date").pipe(isoDate), reason, requested_by: z.enum(["employee", "company"]) });

// ----- leave list view state (the URL) -----

export const LEAVE_PAGE_SIZE = 25;
export const leaveListParamsSchema = z.object({
  employee_id: z.string().regex(/^[a-f0-9]{24}$/).catch(""),
  type_id: z.string().regex(/^[a-f0-9]{24}$/).catch(""),
  status: z.enum(["recorded", "cancelled", ""]).catch(""),
  date_from: z.union([z.literal(""), isoDate]).catch(""),
  date_to: z.union([z.literal(""), isoDate]).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type LeaveListParams = z.infer<typeof leaveListParamsSchema>;

export function parseLeaveListParams(raw: Record<string, string | string[] | undefined>): LeaveListParams {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return leaveListParamsSchema.parse({
    employee_id: first(raw.employee_id) ?? "", type_id: first(raw.type_id) ?? "", status: first(raw.status) ?? "",
    date_from: first(raw.date_from) ?? "", date_to: first(raw.date_to) ?? "", page: first(raw.page),
  });
}

export const leaveListQuery = (p: LeaveListParams) => ({ ...p, page_size: LEAVE_PAGE_SIZE });

// ----- helpers -----

/** "1 day", "2.5 days". */
export const daysText = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? "day" : "days"}`;
/** Day count without the unit, for tables. */
export const dayNum = (n: number | null | undefined) => (n == null ? "-" : Number.isInteger(n) ? String(n) : n.toFixed(1));
