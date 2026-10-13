import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { EmployeeForm } from "@/features/people/employee-form";
import { peopleKeys } from "@/features/people/keys";
import { NotAvailable } from "@/features/people/ui-bits";
import { serverApi } from "@/lib/api/server";
import { getMe } from "@/lib/me";
import { getQueryClient } from "@/lib/query-server";
import { apiHeaders, requireSession } from "@/lib/session";

export const metadata = { title: "Add employee" };

export default async function Page() {
  const me = await getMe();
  if (me.role !== "admin") return <NotAvailable />;
  const session = await requireSession();
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: peopleKeys.options,
    queryFn: async () => {
      const { data } = await serverApi(apiHeaders(session)).GET("/people/employees/options");
      if (!data) throw new Error("Could not load managers");
      return data;
    },
  });
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <EmployeeForm />
    </HydrationBoundary>
  );
}
