import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { MyOverviewPage } from "@/features/people/self-pages";
import { peopleSelf, prefetch } from "@/features/people/server";

export const metadata = { title: "My leave" };

export default async function Page() {
  const { api, queryClient } = await peopleSelf();
  await Promise.all([
    prefetch(queryClient, peopleKeys.me, () => api.GET("/people/me")),
    prefetch(queryClient, peopleKeys.meBalances(null), () => api.GET("/people/me/balances", { params: { query: {} } })),
    prefetch(queryClient, peopleKeys.meLeave(1, "recorded"), () => api.GET("/people/me/leave", { params: { query: { page: 1, page_size: 25, status: "recorded" } } })),
    prefetch(queryClient, peopleKeys.mePolicy, () => api.GET("/people/me/policy")),
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <MyOverviewPage />
    </HydrationBoundary>
  );
}
