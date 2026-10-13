import "server-only";

import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "next/navigation";

import { serverApi } from "@/lib/api/server";
import { getMe } from "@/lib/me";
import { getQueryClient } from "@/lib/query-server";
import { apiHeaders, requireSession } from "@/lib/session";

/**
 * What every HR page starts with: only administrators get in (the API refuses everyone else too), and the page gets
 * an API client for the signed-in user plus this request's QueryClient to prefetch into. Null means "show the notice".
 */
export async function peopleAdmin(): Promise<{ api: ReturnType<typeof serverApi>; queryClient: QueryClient } | null> {
  const me = await getMe();
  if (me.role !== "admin") return null;
  const session = await requireSession();
  return { api: serverApi(apiHeaders(session)), queryClient: getQueryClient() };
}

/** Prefetch one query. A failure is not fatal: the page renders and the browser asks again (and shows the error). */
export async function prefetch<T>(queryClient: QueryClient, queryKey: readonly unknown[], load: () => Promise<{ data?: T }>) {
  await queryClient.prefetchQuery({
    queryKey,
    queryFn: async () => {
      const { data } = await load();
      if (data === undefined) throw new Error("Could not load");
      return data;
    },
  });
}

/** The start of every employee self-service page: employees only. Administrators belong in the HR pages. */
export async function peopleSelf(): Promise<{ api: ReturnType<typeof serverApi>; queryClient: QueryClient }> {
  const me = await getMe();
  if (me.role !== "employee") redirect("/people/employees");
  const session = await requireSession();
  return { api: serverApi(apiHeaders(session)), queryClient: getQueryClient() };
}

/** The start of the requests page: HR, or a reporting manager the company lets approve. Anyone else gets null (show the notice). */
export async function peopleDecider(): Promise<{ api: ReturnType<typeof serverApi>; queryClient: QueryClient } | null> {
  const me = await getMe();
  if (!me.can_approve) return null;
  const session = await requireSession();
  return { api: serverApi(apiHeaders(session)), queryClient: getQueryClient() };
}
