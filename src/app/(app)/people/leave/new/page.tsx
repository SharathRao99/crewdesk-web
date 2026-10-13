import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { LeaveForm } from "@/features/people/leave-form";
import { peopleAdmin, prefetch } from "@/features/people/server";
import { NotAvailable } from "@/features/people/ui-bits";
import { objectId } from "@/lib/schemas";

export const metadata = { title: "Record leave" };

export default async function Page({ searchParams }: PageProps<"/people/leave/new">) {
  const admin = await peopleAdmin();
  if (!admin) return <NotAvailable />;
  const raw = (await searchParams).employee;
  const parsed = objectId.safeParse(Array.isArray(raw) ? raw[0] : raw);
  const employeeId = parsed.success ? parsed.data : "";
  await Promise.all([
    prefetch(admin.queryClient, peopleKeys.leaveTypes, () => admin.api.GET("/people/leave-types", { params: { query: { include_inactive: true } } })),
    prefetch(admin.queryClient, peopleKeys.options, () => admin.api.GET("/people/employees/options")),
    ...(employeeId ? [prefetch(admin.queryClient, peopleKeys.balances(employeeId, null), () => admin.api.GET("/people/employees/{employee_id}/balances", { params: { path: { employee_id: employeeId }, query: {} } }))] : []),
  ]);
  return (
    <HydrationBoundary state={dehydrate(admin.queryClient)}>
      <LeaveForm employeeId={employeeId} />
    </HydrationBoundary>
  );
}
