"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { REVEAL, stagger } from "@/lib/reveal";
import { cn } from "@/lib/utils";

import { RequestSummaryBody, StatusPill, decisionLine } from "./requests-page";
import { useCancelMyRequest, useMyRequests, useRouting } from "./request-queries";
import { formatDate } from "./ui-bits";

/** Who will see a request, in plain words. */
export function RoutingNote() {
  const routing = useRouting().data;
  if (!routing) return <p className="text-sm text-muted-foreground">{" "}</p>;
  return (
    <p className="text-sm text-muted-foreground">
      {routing.manager_name ? <>Requests go to <b className="text-foreground">{routing.manager_name}</b> and HR. Either can approve.</> : <>Requests go to <b className="text-foreground">HR</b>.</>}
    </p>
  );
}

export function MyRequestsPage() {
  const list = useMyRequests();
  const cancel = useCancelMyRequest();
  const rows = list.data;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">My requests</h1>
          <RoutingNote />
        </div>
        <Link href="/people/me/requests/new" className={buttonVariants({ className: "h-10 shrink-0" })}><Plus /> Request leave</Link>
      </div>
      <div className="mt-4">
        {list.isError && !rows ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm"><p>{list.error.message}</p><Button variant="outline" className="mt-3 h-10" onClick={() => list.refetch()}>Try again</Button></div>
        ) : !rows ? (
          <div className="space-y-3" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="font-medium">You have not asked for anything yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Ask for leave here and you will see the answer on this page.</p>
            <Link href="/people/me/requests/new" className={buttonVariants({ className: "mt-4 h-10" })}><Plus /> Request leave</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {rows.map((r, i) => (
              <li key={r.id} className={cn(REVEAL, "rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4")} style={stagger(i)}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="text-xs text-muted-foreground">{r.kind === "leave" ? "Leave request" : r.kind === "wfh" ? "Work from home request" : "Change to last working day"} · sent {formatDate(r.created_at.slice(0, 10))}</div>
                  <StatusPill status={r.status} />
                </div>
                <div className="mt-2"><RequestSummaryBody r={r} /></div>
                {r.reason && <p className="mt-1 text-sm text-muted-foreground">&ldquo;{r.reason}&rdquo;</p>}
                {r.status !== "pending" && <p className="mt-2 text-sm text-muted-foreground">{decisionLine(r)}{r.decision_note ? ` “${r.decision_note}”` : ""}</p>}
                {r.status === "pending" && (
                  <Button variant="outline" className="mt-3 h-10" disabled={cancel.isPending}
                    onClick={async () => { try { await cancel.mutateAsync(r.id); toast.success("Request withdrawn"); } catch (e) { toast.error((e as Error).message); } }}>
                    Withdraw request
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
