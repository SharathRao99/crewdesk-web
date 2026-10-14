"use client";

import { format, formatDistanceToNow } from "date-fns";
import { ArrowLeft, Check, Circle, Loader2 } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { Counts, JobControls, ProgressBar, StatusBadge } from "./job-bits";
import { steps } from "./progress";
import { useJob } from "./queries";

export function JobDetailPage({ id }: { id: string }) {
  const { data: job, isError, error } = useJob(id);
  if (isError) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="font-medium">{error.message}</p>
        <Link href="/hiring/jobs" className={buttonVariants({ className: "mt-4 h-10" })}>Back to runs</Link>
      </div>
    );
  }
  if (!job) return <Skeleton className="mx-auto h-96 max-w-3xl" />;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div>
        <Link href="/hiring/jobs" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Runs</Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">{job.role}</h1>
          <StatusBadge job={job} />
        </div>
        <p className="text-sm text-muted-foreground">
          Started by {job.created_by} {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
          {job.finished_at && `, finished ${format(new Date(job.finished_at), "d MMM yyyy, HH:mm")}`}
        </p>
      </div>

      <section className="rounded-lg border p-4" aria-label="Progress">
        <ol className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps(job).map((s) => (
            <li key={s.label} className={cn("flex items-center gap-2 text-sm", s.state === "waiting" && "text-muted-foreground")} aria-current={s.state === "active" ? "step" : undefined}>
              {s.state === "done" ? <Check className="size-4 text-emerald-600" /> : s.state === "active" && job.status === "running" ? <Loader2 className="size-4 animate-spin" /> : <Circle className="size-4" />}
              {s.label}
            </li>
          ))}
        </ol>
        <ProgressBar job={job} />
        <p className="mt-3 text-sm"><Counts job={job} /></p>
        {job.contacts_total > 0 && job.phase !== "processing" && <p className="text-sm text-muted-foreground">Contact links: {job.contacts_done} of {job.contacts_total}</p>}
        {job.note && <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">{job.note}</p>}
        {job.error && <p role="alert" className="mt-2 text-sm text-destructive">{job.error}</p>}
        <div className="mt-4"><JobControls job={job} /></div>
      </section>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Kept", job.kept], ["Not mainly the skill", job.not_primary], ["Outside the places", job.dropped], ["Skipped", job.errors]].filter(([, value]) => Number(value) > 0).map(([label, value]) => (
          <div key={label as string} className="rounded-lg border p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {job.removed > 0 && <p className="text-sm text-muted-foreground">{job.removed} people who no longer match were removed.</p>}

      {job.kept > 0 && (
        <Link href={`/hiring/candidates?role=${encodeURIComponent(job.role)}&sort=score`} className={buttonVariants({ variant: "outline", className: "h-10 w-fit" })}>See the {job.kept} people found</Link>
      )}

      <section aria-label="Activity">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Activity</h2>
        <ul className="flex flex-col divide-y rounded-lg border">
          {job.events.map((e, i) => (
            <li key={i} className="flex gap-3 px-3 py-2 text-sm">
              <time className="w-28 shrink-0 text-xs tabular-nums text-muted-foreground" dateTime={e.at}>{format(new Date(e.at), "d MMM HH:mm:ss")}</time>
              <span className={cn(e.level === "error" && "text-destructive", e.level === "warn" && "text-amber-700 dark:text-amber-400")}>{e.message}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
