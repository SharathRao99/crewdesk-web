import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Suspense } from "react";

import { EmployeesPage } from "@/features/people/employees-page";
import { peopleKeys } from "@/features/people/keys";
import { listQuery, parseListParams } from "@/features/people/schema";
import { EmployeeListSkeleton } from "@/features/people/skeletons";
import { NotAvailable } from "@/features/people/ui-bits";
import { serverApi } from "@/lib/api/server";
import { getMe } from "@/lib/me";
import { getQueryClient } from "@/lib/query-server";
import { apiHeaders, requireSession } from "@/lib/session";

export const metadata = { title: "Employees" };

export default async function Page({ searchParams }: PageProps<"/people/employees">) {
  const me = await getMe();
  if (me.role !== "admin") return <NotAvailable />;

  // Fetch the first view here, on the server, so the page arrives with its data. If this fails the page still
  // renders and the browser asks again (and shows the error with a retry button).
  const params = parseListParams(await searchParams);
  const session = await requireSession();
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: peopleKeys.list(params),
    queryFn: async () => {
      const { data } = await serverApi(apiHeaders(session)).GET("/people/employees", { params: { query: listQuery(params) } });
      if (!data) throw new Error("Could not load employees");
      return data;
    },
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={<EmployeeListSkeleton />}>
        <EmployeesPage />
      </Suspense>
    </HydrationBoundary>
  );
}
