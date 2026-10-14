import { HydrationBoundary, dehydrate } from "@tanstack/react-query";

import { peopleKeys } from "@/features/people/keys";
import { peopleAdmin, prefetch } from "@/features/people/server";
import { NotAvailable } from "@/features/people/ui-bits";
import { RecordWfhForm } from "@/features/people/wfh-form";

export const metadata = { title: "Record work from home" };

export default async function Page() {
  const admin = await peopleAdmin();
  if (!admin) return <NotAvailable />;
  await prefetch(admin.queryClient, peopleKeys.options, () => admin.api.GET("/people/employees/options"));
  return (
    <HydrationBoundary state={dehydrate(admin.queryClient)}>
      <RecordWfhForm />
    </HydrationBoundary>
  );
}
