import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { peopleKeys } from "@/features/people/keys";
import { RequestsPage } from "@/features/people/requests-page";
import { peopleDecider, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { NotAnApprover } from "@/features/people/ui-bits";

export const metadata = { title: "Requests" };

export default async function Page({ searchParams }: PageProps<"/people/requests">) {
  const decider = await peopleDecider();
  if (!decider) return <NotAnApprover />;
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const asked = first(raw.status);
  const status = asked === "approved" || asked === "rejected" || asked === "cancelled" ? asked : "pending"; // the same reading the page does
  const page = Math.min(Math.max(Number.parseInt(first(raw.page) ?? "1", 10) || 1, 1), 10_000);
  await Promise.all([
    prefetch(decider.queryClient, peopleKeys.requestsList(status, page), () => decider.api.GET("/people/requests", { params: { query: { status, page, page_size: 25 } } })),
    prefetch(decider.queryClient, peopleKeys.requestsSummary, () => decider.api.GET("/people/requests/summary")),
  ]);
  return (
    <HydrationBoundary state={dehydrate(decider.queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton rows={3} />}>
        <RequestsPage />
      </Suspense>
    </HydrationBoundary>
  );
}
