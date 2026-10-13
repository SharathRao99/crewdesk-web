import type { ListParams } from "./schema";

// Query keys for People. A plain module (not "use client"), so server pages can prefetch under exactly the
// keys the browser's useQuery asks for.
export const peopleKeys = {
  all: ["people"] as const,
  lists: () => ["people", "employees", "list"] as const,
  list: (p: ListParams) => ["people", "employees", "list", p] as const,
  detail: (id: string) => ["people", "employees", "detail", id] as const,
  options: ["people", "employees", "options"] as const,
};
