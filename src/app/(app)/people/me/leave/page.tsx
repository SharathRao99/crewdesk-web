import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { peopleKeys } from "@/features/people/keys";
import { MyLeavePage } from "@/features/people/self-pages";
import { peopleSelf, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";

export const metadata = { title: "Leave history" };

export default async function Page({ searchParams }: PageProps<"/people/me/leave">) {
  const { api, queryClient } = await peopleSelf();
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const page = Math.min(Math.max(Number.parseInt(first(raw.page) ?? "1", 10) || 1, 1), 10_000);
  const status = first(raw.status) === "recorded" || first(raw.status) === "cancelled" ? (first(raw.status) as string) : ""; // the same reading the page does
  await prefetch(queryClient, peopleKeys.meLeave(page, status), () => api.GET("/people/me/leave", { params: { query: { page, page_size: 25, status } } }));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton rows={5} />}>
        <MyLeavePage />
      </Suspense>
    </HydrationBoundary>
  );
}
