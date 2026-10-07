import { Suspense } from "react";

import { CandidatesPage } from "@/features/candidates/candidates-page";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Candidates · Talent Sourcer" };

export default async function Page() {
  await requireSession();
  // The filters live in the URL, which needs a Suspense boundary.
  return (
    <Suspense>
      <CandidatesPage />
    </Suspense>
  );
}
