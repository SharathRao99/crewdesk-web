import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { peopleKeys } from "@/features/people/keys";
import { MyHolidaysPage } from "@/features/people/self-pages";
import { peopleSelf, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { currentYear } from "@/features/people/years";

export const metadata = { title: "Holidays" };

export default async function Page({ searchParams }: PageProps<"/people/me/holidays">) {
  const { api, queryClient } = await peopleSelf();
  const raw = (await searchParams).year;
  const asked = Number(Array.isArray(raw) ? raw[0] : raw);
  const year = Number.isInteger(asked) && asked >= 1970 && asked <= 2200 ? asked : currentYear();
  await prefetch(queryClient, peopleKeys.meHolidays(year), () => api.GET("/people/me/holidays", { params: { query: { year } } }));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton rows={4} />}>
        <MyHolidaysPage />
      </Suspense>
    </HydrationBoundary>
  );
}
