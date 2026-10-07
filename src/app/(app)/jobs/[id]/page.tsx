import { JobDetailPage } from "@/features/jobs/job-detail-page";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Sourcing run · Talent Sourcer" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  return <JobDetailPage id={id} />;
}
