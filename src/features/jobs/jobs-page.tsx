"use client";

import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { Counts, JobControls, ProgressBar, StatusBadge } from "./job-bits";
import { isActive } from "./progress";
import { useJobs } from "./queries";

export function JobsPage() {
  const { data: jobs, isError, refetch } = useJobs();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Sourcing runs</h1>
        <p className="text-sm text-muted-foreground">Searches that find and score people for a role. They run in the background, so you can leave this page.</p>
      </div>
      {isError ? (
        <div className="rounded-lg border py-10 text-center"><p className="font-medium">Could not load runs</p><Button className="mt-3 h-10" onClick={() => refetch()}>Try again</Button></div>
      ) : !jobs ? (
        <div className="flex flex-col gap-3" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center">
          <p className="font-medium">No runs yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Start one from a role on the Roles page.</p>
          <Link href="/hiring/roles" className="mt-4 inline-block text-primary underline">Go to roles</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {jobs.map((job) => (
            <li key={job.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/hiring/jobs/${job.id}`} className="font-medium text-primary hover:underline">{job.role}</Link>
                  <p className="text-xs text-muted-foreground">Started by {job.created_by}, {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</p>
                </div>
                <StatusBadge job={job} />
              </div>
              {isActive(job) || job.status === "done" ? <div className="mt-3"><ProgressBar job={job} /></div> : null}
              <p className="mt-2 text-sm text-muted-foreground"><Counts job={job} /></p>
              {job.note && <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">{job.note}</p>}
              {job.error && <p role="alert" className="mt-1 text-sm text-destructive">{job.error}</p>}
              <div className="mt-3"><JobControls job={job} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
