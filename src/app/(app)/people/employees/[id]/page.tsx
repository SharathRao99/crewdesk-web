import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { EmployeeDetailPage } from "@/features/people/employee-detail-page";
import { peopleKeys } from "@/features/people/keys";
import { NotAvailable } from "@/features/people/ui-bits";
import { serverApi } from "@/lib/api/server";
import { getMe } from "@/lib/me";
import { getQueryClient } from "@/lib/query-server";
import { apiHeaders, requireSession } from "@/lib/session";
import { objectId } from "@/lib/schemas";

export const metadata = { title: "Employee" };

export default async function Page({ params }: PageProps<"/people/employees/[id]">) {
  const me = await getMe();
  if (me.role !== "admin") return <NotAvailable />;
  const { id } = await params;
  if (!objectId.safeParse(id).success) notFound(); // never send a malformed id to the API

  const session = await requireSession();
  const api = serverApi(apiHeaders(session));
  // Both at once: the employee and the manager choices the form needs.
  const [employee, options, balances] = await Promise.all([
    api.GET("/people/employees/{employee_id}", { params: { path: { employee_id: id } } }),
    api.GET("/people/employees/options"),
    api.GET("/people/employees/{employee_id}/balances", { params: { path: { employee_id: id }, query: {} } }),
  ]);
  if (employee.response.status === 404) notFound();

  const queryClient = getQueryClient();
  if (employee.data) queryClient.setQueryData(peopleKeys.detail(id), employee.data);
  if (options.data) queryClient.setQueryData(peopleKeys.options, options.data);
  if (balances.data) queryClient.setQueryData(peopleKeys.balances(id, null), balances.data);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <EmployeeDetailPage id={id} />
    </HydrationBoundary>
  );
}
