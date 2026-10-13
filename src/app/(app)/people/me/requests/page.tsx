import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { MyRequestsPage } from "@/features/people/my-requests-page";
import { peopleSelf, prefetch } from "@/features/people/server";

export const metadata = { title: "My requests" };

export default async function Page() {
  const { api, queryClient } = await peopleSelf();
  await Promise.all([
    prefetch(queryClient, peopleKeys.myRequests(""), () => api.GET("/people/me/requests", { params: { query: { status: "" } } })),
    prefetch(queryClient, peopleKeys.routing, () => api.GET("/people/me/request-routing")),
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <MyRequestsPage />
    </HydrationBoundary>
  );
}
