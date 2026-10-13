import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { HolidaysPage } from "@/features/people/holidays-page";
import { peopleKeys } from "@/features/people/keys";
import { peopleAdmin, prefetch } from "@/features/people/server";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { currentYear } from "@/features/people/years";
import { NotAvailable } from "@/features/people/ui-bits";

export const metadata = { title: "Holidays" };

export default async function Page({ searchParams }: PageProps<"/people/holidays">) {
  const admin = await peopleAdmin();
  if (!admin) return <NotAvailable />;
  const raw = (await searchParams).year;
  const asked = Number(Array.isArray(raw) ? raw[0] : raw);
  const year = Number.isInteger(asked) && asked >= 1970 && asked <= 2200 ? asked : currentYear(); // the same year the page will show
  await prefetch(admin.queryClient, peopleKeys.holidays(year), () => admin.api.GET("/people/holidays", { params: { query: { year } } }));
  return (
    <HydrationBoundary state={dehydrate(admin.queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton rows={4} />}>
        <HolidaysPage />
      </Suspense>
    </HydrationBoundary>
  );
}
