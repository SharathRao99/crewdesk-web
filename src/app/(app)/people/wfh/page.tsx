import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { peopleKeys } from "@/features/people/keys";
import { monthSchema, thisMonth } from "@/features/people/leave-schema";
import { peopleDecider, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { NotAnApprover } from "@/features/people/ui-bits";
import { WfhPage } from "@/features/people/wfh-pages";

export const metadata = { title: "Work from home" };

export default async function Page({ searchParams }: PageProps<"/people/wfh">) {
  const decider = await peopleDecider();
  if (!decider) return <NotAnApprover />;
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const asked = monthSchema.safeParse(first(raw.month));
  const month = asked.success ? asked.data : thisMonth(); // the same reading the page does
  const employee = /^[a-f0-9]{24}$/.test(first(raw.employee_id) ?? "") ? (first(raw.employee_id) as string) : "";
  const page = Math.min(Math.max(Number.parseInt(first(raw.page) ?? "1", 10) || 1, 1), 10_000);
  await Promise.all([
    prefetch(decider.queryClient, peopleKeys.wfhSummary(month), () => decider.api.GET("/people/wfh/summary", { params: { query: { month } } })),
    prefetch(decider.queryClient, peopleKeys.wfhList(month, employee, page), () => decider.api.GET("/people/wfh", { params: { query: { month, employee_id: employee, page, page_size: 25 } } })),
  ]);
  return (
    <HydrationBoundary state={dehydrate(decider.queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton rows={4} />}>
        <WfhPage />
      </Suspense>
    </HydrationBoundary>
  );
}
