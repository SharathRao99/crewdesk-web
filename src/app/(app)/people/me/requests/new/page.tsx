import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { RequestLeaveForm } from "@/features/people/request-leave-form";
import { peopleSelf, prefetch } from "@/features/people/server";

export const metadata = { title: "Request leave" };

export default async function Page() {
  const { api, queryClient } = await peopleSelf();
  await Promise.all([
    prefetch(queryClient, peopleKeys.meBalances(null), () => api.GET("/people/me/balances", { params: { query: {} } })),
    prefetch(queryClient, peopleKeys.routing, () => api.GET("/people/me/request-routing")),
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <RequestLeaveForm />
    </HydrationBoundary>
  );
}
