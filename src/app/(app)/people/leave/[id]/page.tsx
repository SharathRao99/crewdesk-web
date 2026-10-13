import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { peopleKeys } from "@/features/people/keys";
import { LeaveDetailPage } from "@/features/people/leave-detail-page";
import { peopleAdmin } from "@/features/people/server";
import { NotAvailable } from "@/features/people/ui-bits";
import { objectId } from "@/lib/schemas";

export const metadata = { title: "Leave" };

export default async function Page({ params }: PageProps<"/people/leave/[id]">) {
  const admin = await peopleAdmin();
  if (!admin) return <NotAvailable />;
  const { id } = await params;
  if (!objectId.safeParse(id).success) notFound(); // never send a malformed id to the API
  const [leave, options] = await Promise.all([
    admin.api.GET("/people/leave/{leave_id}", { params: { path: { leave_id: id } } }),
    admin.api.GET("/people/employees/options"),
  ]);
  if (leave.response.status === 404) notFound();
  if (leave.data) admin.queryClient.setQueryData(peopleKeys.leaveDetail(id), leave.data);
  if (options.data) admin.queryClient.setQueryData(peopleKeys.options, options.data);
  return (
    <HydrationBoundary state={dehydrate(admin.queryClient)}>
      <LeaveDetailPage id={id} />
    </HydrationBoundary>
  );
}
