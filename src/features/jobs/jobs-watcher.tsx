"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import { isActive } from "./progress";
import { useJobs } from "./queries";

/** Says so when a run you were waiting for finishes, wherever you are in the app. Renders nothing. */
export function JobsWatcher() {
  const router = useRouter();
  const { data: jobs } = useJobs();
  const seen = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    if (!jobs) return;
    const before = seen.current;
    seen.current = new Map(jobs.map((j) => [j.id, j.status])); // the first look only records what is there, so old runs never trigger a message
    if (!before) return;
    for (const job of jobs) {
      const was = before.get(job.id);
      if (!was || !["queued", "running", "paused"].includes(was) || isActive(job)) continue;
      const open = { label: "View", onClick: () => router.push(`/hiring/jobs/${job.id}`) };
      if (job.status === "done") toast.success(`Finished: ${job.role}. Found ${job.kept} people.`, { action: open, duration: 15_000 });
      else if (job.status === "failed") toast.error(`A run for ${job.role} stopped with an error.`, { action: open, duration: 15_000 });
    }
  }, [jobs, router]);

  return null;
}
