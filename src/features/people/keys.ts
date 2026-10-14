import type { LeaveListParams } from "./leave-schema";
import type { ListParams } from "./schema";

// Query keys for People. A plain module (not "use client"), so server pages can prefetch under exactly the
// keys the browser's useQuery asks for.
export const peopleKeys = {
  all: ["people"] as const,
  lists: () => ["people", "employees", "list"] as const,
  list: (p: ListParams) => ["people", "employees", "list", p] as const,
  detail: (id: string) => ["people", "employees", "detail", id] as const,
  options: ["people", "employees", "options"] as const,
  policy: ["people", "policy"] as const,
  leaveTypes: ["people", "leave-types"] as const,
  holidays: (year: number) => ["people", "holidays", year] as const,
  leaveLists: () => ["people", "leave", "list"] as const,
  leaveList: (p: LeaveListParams) => ["people", "leave", "list", p] as const,
  leaveDetail: (id: string) => ["people", "leave", "detail", id] as const,
  balances: (employeeId: string, year: number | null) => ["people", "balances", employeeId, year] as const,
  balancesOf: (employeeId: string) => ["people", "balances", employeeId] as const,
  adjustments: (employeeId: string) => ["people", "adjustments", employeeId] as const,
  // requests: what the people who decide see, and what an employee sees of their own
  requestsSummary: ["people", "requests", "summary"] as const,
  requestsList: (status: string, page: number) => ["people", "requests", "list", status, page] as const,
  myRequests: (status: string) => ["people", "me", "requests", status] as const,
  routing: ["people", "me", "routing"] as const,
  // work from home
  wfhSummary: (month: string) => ["people", "wfh", "summary", month] as const,
  wfhList: (month: string, employeeId: string, page: number) => ["people", "wfh", "list", month, employeeId, page] as const,
  wfhMine: (month: string) => ["people", "me", "wfh", month] as const,
  // an employee's own view of themselves
  me: ["people", "me"] as const,
  meBalances: (year: number | null) => ["people", "me", "balances", year] as const,
  meLeave: (page: number, status: string) => ["people", "me", "leave", page, status] as const,
  meHolidays: (year: number) => ["people", "me", "holidays", year] as const,
  mePolicy: ["people", "me", "policy"] as const,
};
