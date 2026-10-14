import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { peopleSelf, prefetch } from "@/features/people/server";
import { RequestWfhForm } from "@/features/people/wfh-form";

export const metadata = { title: "Request work from home" };

export default async function Page() {
  const { api, queryClient } = await peopleSelf();
  await prefetch(queryClient, peopleKeys.routing, () => api.GET("/people/me/request-routing"));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <RequestWfhForm />
    </HydrationBoundary>
  );
}
