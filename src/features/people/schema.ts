import { z } from "zod";

import { email, isoDate, requiredText, text } from "@/lib/schemas";

// The same limits the API enforces (sourcer/people/store.py); the API remains the authority.
const phone = z
  .string()
  .trim()
  .max(20, "Phone must be 20 characters or fewer")
  .refine((v) => v === "" || /^[0-9+()\-. ]{5,20}$/.test(v), "Use digits, spaces and + ( ) - . only, 5 to 20 characters");

const employeeNo = z
  .string()
  .trim()
  .max(20, "Employee number must be 20 characters or fewer")
  .refine((v) => v === "" || /^[A-Za-z0-9][A-Za-z0-9._\-/]*$/.test(v), "Use letters, digits and . _ - / only");

export const employeeFormSchema = z.object({
  name: requiredText(100, "Name"),
  work_email: email,
  joining_date: z.string().min(1, "Choose the joining date").pipe(isoDate),
  employee_no: employeeNo, // blank = assigned automatically
  phone,
  designation: text(80),
  department: text(80),
  manager_id: z.string(), // "" = nobody
  status: z.enum(["active", "inactive"]),
  is_manager: z.boolean(), // can approve their team's requests
});
export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;

export const EMPTY_EMPLOYEE: EmployeeFormValues = {
  name: "", work_email: "", joining_date: "", employee_no: "", phone: "", designation: "", department: "", manager_id: "", status: "active", is_manager: false,
};

const blank = (v: string) => (v === "" ? null : v);

/** The body for POST (a new employee). Status is not sent: new people start active. Manager is sent only when ticked
 *  (otherwise it follows the reporting line: giving someone a team makes them a manager). */
export function toCreatePayload(v: EmployeeFormValues) {
  return {
    ...(v.is_manager ? { is_manager: true } : {}),
    name: v.name, work_email: v.work_email, joining_date: v.joining_date, employee_no: blank(v.employee_no), phone: blank(v.phone),
    designation: blank(v.designation), department: blank(v.department), manager_id: blank(v.manager_id),
  };
}

/** The body for PATCH: everything in the form, so what is shown is what is saved. Manager is sent only if HR changed it,
 *  so saving other details never turns "follows the reporting line" into a fixed choice. */
export function toPatchPayload(v: EmployeeFormValues, wasManager?: boolean) {
  const { is_manager: _ignored, ...rest } = toCreatePayload(v) as ReturnType<typeof toCreatePayload> & { is_manager?: boolean };
  void _ignored;
  return {
    ...rest, employee_no: v.employee_no === "" ? undefined : v.employee_no, status: v.status,
    ...(wasManager !== undefined && v.is_manager !== wasManager ? { is_manager: v.is_manager } : {}),
  };
}

// ----- list view state (the URL) -----

export const SORT_KEYS = ["name", "joining_date", "employee_no"] as const;
export const PAGE_SIZE = 25;

export const listParamsSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(["active", "inactive", ""]).catch(""),
  sort: z.enum(SORT_KEYS).catch("name"),
  order: z.enum(["asc", "desc"]).catch("asc"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type ListParams = z.infer<typeof listParamsSchema>;

/** Reads search params from the URL (server or browser). Anything invalid falls back to the default instead of failing. */
export function parseListParams(raw: Record<string, string | string[] | undefined>): ListParams {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return listParamsSchema.parse({ q: first(raw.q) ?? "", status: first(raw.status) ?? "", sort: first(raw.sort), order: first(raw.order), page: first(raw.page) });
}

/** The query string the API expects. */
export function listQuery(p: ListParams) {
  return { q: p.q, status: p.status, sort: p.sort, order: p.order, page: p.page, page_size: PAGE_SIZE };
}
