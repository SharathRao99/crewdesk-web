import type { JobOut } from "@/lib/api/types";

export type Step = { label: string; state: "done" | "active" | "waiting" };

const ACTIVE = new Set(["queued", "running", "paused"]);
export const isActive = (job: Pick<JobOut, "status">) => ACTIVE.has(job.status);

/** 0-100, or null when the run is still searching and cannot say how much is left. */
export function percent(job: Pick<JobOut, "status" | "phase" | "total" | "cursor" | "contacts_total" | "contacts_done">): number | null {
  if (job.status === "done") return 100;
  if (job.phase === "waiting" || job.phase === "discovering" || job.total === 0) return job.phase === "finished" ? 100 : null;
  const people = job.cursor / job.total;
  const contacts = job.contacts_total > 0 ? job.contacts_done / job.contacts_total : job.phase === "contacts" || job.phase === "finished" ? 1 : 0;
  // Checking people is the long part, so it counts for 90% of the bar and the contact links for the rest.
  return Math.min(100, Math.round((people * 0.9 + contacts * 0.1) * 100));
}

export function steps(job: Pick<JobOut, "phase" | "status">): Step[] {
  const order = ["discovering", "processing", "contacts", "finished"];
  const at = job.status === "done" ? 3 : Math.max(0, order.indexOf(job.phase));
  const labels = ["Searching GitHub", "Checking people", "Adding contact links", "Finished"];
  return labels.map((label, i) => ({
    label,
    state: job.status === "done" || i < at ? "done" : i === at && job.phase !== "waiting" ? "active" : "waiting",
  }));
}

export const STATUS_LABEL: Record<string, string> = {
  queued: "Waiting for the worker",
  running: "Running",
  paused: "Paused",
  cancelled: "Cancelled",
  failed: "Stopped with an error",
  done: "Finished",
};

/** What a person can do to a run right now. */
export function actions(job: Pick<JobOut, "status" | "control">): ("pause" | "resume" | "cancel")[] {
  if (job.control) return []; // a request is already waiting for the worker
  switch (job.status) {
    case "queued": return ["pause", "cancel"];
    case "running": return ["pause", "cancel"];
    case "paused": return ["resume", "cancel"];
    case "failed": return ["resume", "cancel"];
    default: return [];
  }
}
