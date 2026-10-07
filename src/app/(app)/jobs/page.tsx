import { JobsPage } from "@/features/jobs/jobs-page";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Sourcing runs · Talent Sourcer" };

export default async function Page() {
  await requireSession();
  return <JobsPage />;
}
