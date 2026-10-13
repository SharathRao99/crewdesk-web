import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { peopleKeys } from "@/features/people/keys";
import { LeavePage } from "@/features/people/leave-page";
import { leaveListQuery, parseLeaveListParams } from "@/features/people/leave-schema";
import { peopleAdmin, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { NotAvailable } from "@/features/people/ui-bits";

export const metadata = { title: "Leave" };

export default async function Page({ searchParams }: PageProps<"/people/leave">) {
  const admin = await peopleAdmin();
  if (!admin) return <NotAvailable />;
  const params = parseLeaveListParams(await searchParams);
  await Promise.all([
    prefetch(admin.queryClient, peopleKeys.leaveList(params), () => admin.api.GET("/people/leave", { params: { query: leaveListQuery(params) } })),
    prefetch(admin.queryClient, peopleKeys.leaveTypes, () => admin.api.GET("/people/leave-types", { params: { query: { include_inactive: true } } })),
    prefetch(admin.queryClient, peopleKeys.options, () => admin.api.GET("/people/employees/options")),
  ]);
  return (
    <HydrationBoundary state={dehydrate(admin.queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton />}>
        <LeavePage />
      </Suspense>
    </HydrationBoundary>
  );
}
