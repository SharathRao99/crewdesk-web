import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { peopleKeys } from "@/features/people/keys";
import { monthSchema, thisMonth } from "@/features/people/leave-schema";
import { peopleSelf, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { MyWfhPage } from "@/features/people/wfh-pages";

export const metadata = { title: "Work from home" };

export default async function Page({ searchParams }: PageProps<"/people/me/wfh">) {
  const { api, queryClient } = await peopleSelf();
  const raw = (await searchParams).month;
  const asked = monthSchema.safeParse(Array.isArray(raw) ? raw[0] : raw);
  const month = asked.success ? asked.data : thisMonth();
  await prefetch(queryClient, peopleKeys.wfhMine(month), () => api.GET("/people/me/wfh", { params: { query: { month } } }));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton rows={3} />}>
        <MyWfhPage />
      </Suspense>
    </HydrationBoundary>
  );
}
