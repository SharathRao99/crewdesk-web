import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { PolicyPage } from "@/features/people/policy-page";
import { peopleAdmin, prefetch } from "@/features/people/server";
import { NotAvailable } from "@/features/people/ui-bits";

export const metadata = { title: "Company rules" };

export default async function Page() {
  const admin = await peopleAdmin();
  if (!admin) return <NotAvailable />;
  await Promise.all([
    prefetch(admin.queryClient, peopleKeys.policy, () => admin.api.GET("/people/policy")),
    prefetch(admin.queryClient, peopleKeys.leaveTypes, () => admin.api.GET("/people/leave-types", { params: { query: { include_inactive: true } } })),
  ]);
  return (
    <HydrationBoundary state={dehydrate(admin.queryClient)}>
      <PolicyPage />
    </HydrationBoundary>
  );
}
