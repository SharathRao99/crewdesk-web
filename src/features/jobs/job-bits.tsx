"use client";

import { Pause, Play, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { JobOut } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { useJobAction } from "./queries";
import { STATUS_LABEL, actions, percent } from "./progress";

const TONE: Record<string, string> = {
  queued: "bg-muted text-foreground",
  running: "bg-blue-600 text-white",
  paused: "bg-amber-500 text-black",
  cancelled: "bg-muted text-muted-foreground",
  failed: "bg-destructive text-white",
  done: "bg-emerald-600 text-white",
};

export function StatusBadge({ job }: { job: Pick<JobOut, "status" | "control"> }) {
  const label = job.control === "pause" ? "Pausing…" : job.control === "cancel" ? "Cancelling…" : STATUS_LABEL[job.status] ?? job.status;
  return <Badge className={cn(TONE[job.status] ?? "")}>{label}</Badge>;
}

export function ProgressBar({ job }: { job: JobOut }) {
  const value = percent(job);
  const running = job.status === "running";
  return (
    <div
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value ?? undefined}
      aria-valuetext={value === null ? "Searching" : `${value}%`}
      className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full bg-primary transition-[width]", value === null && running && "w-1/3 animate-pulse")}
        style={value === null ? undefined : { width: `${value}%` }}
      />
    </div>
  );
}

export function JobControls({ job, size = "default" }: { job: JobOut; size?: "default" | "sm" }) {
  const act = useJobAction();
  const available = actions(job);
  if (!available.length) return null;
  const icon = { pause: <Pause />, resume: <Play />, cancel: <X /> };
  const label = { pause: "Pause", resume: job.status === "failed" ? "Try again" : "Resume", cancel: "Cancel" };
  return (
    <div className="flex flex-wrap gap-2">
      {available.map((a) => (
        <Button key={a} variant={a === "resume" ? "default" : "outline"} size={size} className="h-10" disabled={act.isPending} onClick={() => act.mutate({ id: job.id, action: a })}>
          {icon[a]} {label[a]}
        </Button>
      ))}
    </div>
  );
}

/** A one-line summary of what a run has done so far. */
export function Counts({ job }: { job: JobOut }) {
  if (job.total === 0) return <span>Searching GitHub for people…</span>;
  return (
    <span className="tabular-nums">
      Checked {job.cursor} of {job.total} · {job.kept} kept
      {job.errors > 0 && ` · ${job.errors} skipped after errors`}
    </span>
  );
}
