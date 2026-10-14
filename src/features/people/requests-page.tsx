"use client";

import { CircleAlert } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/shell/me-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/features/candidates/pagination-bar";
import type { RequestOut } from "@/lib/api/types";
import { REVEAL, stagger } from "@/lib/reveal";
import { cn } from "@/lib/utils";

import { Field, ServerError } from "./fields";
import { dateSpan } from "./leave-page";
import { approveSchema, dayNum, daysText, rejectSchema } from "./leave-schema";
import { useApprove, useReject, useRequestList } from "./request-queries";
import { formatDate } from "./ui-bits";

export const REQUEST_TABS = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"], ["cancelled", "Withdrawn"]] as const;
const parsers = { status: parseAsStringLiteral(REQUEST_TABS.map(([v]) => v)).withDefault("pending"), page: parseAsInteger.withDefault(1) };

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { text: string; variant: "success" | "warning" | "outline" | "destructive" }> = {
    pending: { text: "Waiting", variant: "warning" }, approved: { text: "Approved", variant: "success" },
    rejected: { text: "Rejected", variant: "destructive" }, cancelled: { text: "Withdrawn", variant: "outline" },
  };
  const m = map[status] ?? map.pending;
  return <Badge variant={m.variant}>{m.text}</Badge>;
}

/** One line saying what was decided, and by whom. */
export function decisionLine(r: RequestOut) {
  if (r.status === "pending") return null;
  if (r.status === "cancelled") return r.decided_by_kind === "system" ? "Withdrawn automatically." : "Withdrawn by the employee.";
  const who = r.decided_by_kind === "hr" ? "HR" : r.decided_by_name ?? "their manager";
  return `${r.status === "approved" ? "Approved" : "Rejected"} by ${who}${r.decided_at ? ` on ${formatDate(r.decided_at.slice(0, 10))}` : ""}.`;
}

export function RequestSummaryBody({ r }: { r: RequestOut }) {
  if (r.leave) {
    return (
      <div className="text-sm">
        <span className="font-medium">{r.leave.type_name}</span> · {daysText(r.leave.days)}
        <div className="text-muted-foreground">{dateSpan(r.leave)}</div>
      </div>
    );
  }
  if (r.wfh) {
    return <div className="text-sm"><span className="font-medium">Work from home</span> · {daysText(r.wfh.days)}<div className="text-muted-foreground">{dateSpan(r.wfh)}</div></div>;
  }
  return r.notice ? <div className="text-sm">Last working day: <span className="text-muted-foreground">{formatDate(r.notice.from_date)} to</span> <span className="font-medium">{formatDate(r.notice.to_date)}</span></div> : null;
}

/** The requests waiting for this person to decide, and the ones already decided. HR sees everyone's; a manager sees their team's. */
export function RequestsPage() {
  const me = useMe();
  const [f, setF] = useQueryStates(parsers, { history: "replace", clearOnDefault: true });
  const list = useRequestList(f.status, f.page);
  const rows = list.data?.items;
  const total = list.data?.total ?? 0;
  const [deciding, setDeciding] = useState<{ request: RequestOut; action: "approve" | "reject" } | null>(null);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="text-xl font-semibold">{me.role === "admin" ? "Requests" : "Team requests"}</h1>
      <p className="text-sm text-muted-foreground">
        {me.role === "admin" ? "Leave, work from home and last-day requests from employees. A reporting manager can decide their team's requests too (you can switch that off under Company rules)." : "Requests from the people who report to you. HR can decide them too."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Show">
        {REQUEST_TABS.map(([value, label]) => (
          <Button key={value} variant={f.status === value ? "default" : "outline"} className="h-10" aria-pressed={f.status === value} onClick={() => setF({ status: value, page: 1 })}>{label}</Button>
        ))}
      </div>
      <div className="mt-4">
        {list.isError && !rows ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm"><p>{list.error.message}</p><Button variant="outline" className="mt-3 h-10" onClick={() => list.refetch()}>Try again</Button></div>
        ) : !rows ? (
          <div className="space-y-3" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="font-medium">{f.status === "pending" ? "Nothing is waiting for you" : `No ${REQUEST_TABS.find(([v]) => v === f.status)?.[1].toLowerCase()} requests`}</p>
            <p className="mt-1 text-sm text-muted-foreground">{f.status === "pending" ? "New requests show up here, and in the menu." : "They will be listed here when there are some."}</p>
          </div>
        ) : (
          <ul className="space-y-3"><AnimatePresence initial={false}>{rows.map((r, i) => <RequestCard key={r.id} r={r} index={i} onDecide={(action) => setDeciding({ request: r, action })} />)}</AnimatePresence></ul>
        )}
      </div>
      {rows && total > 0 && <PaginationBar page={f.page} total={total} pageSize={25} busy={list.isFetching} onPage={(page) => setF({ page })} />}
      {deciding?.action === "approve" && <ApproveDialog r={deciding.request} isHr={me.role === "admin"} onClose={() => setDeciding(null)} />}
      {deciding?.action === "reject" && <RejectDialog r={deciding.request} onClose={() => setDeciding(null)} />}
    </div>
  );
}

function RequestCard({ r, index, onDecide }: { r: RequestOut; index: number; onDecide: (action: "approve" | "reject") => void }) {
  const year = r.balance?.years[0];
  return (
    <m.li
      className={cn(REVEAL, "overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4")} style={stagger(index)}
      exit={{ opacity: 0, x: 24, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0, borderWidth: 0, transition: { duration: 0.3 } }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium">{r.employee_name ?? "Former employee"}</div>
          <div className="text-xs text-muted-foreground">{r.kind === "leave" ? "Leave request" : r.kind === "wfh" ? "Work from home request" : "Wants to change their last working day"} · sent {formatDate(r.created_at.slice(0, 10))}</div>
        </div>
        <StatusPill status={r.status} />
      </div>
      <div className="mt-2"><RequestSummaryBody r={r} /></div>
      {r.reason && <p className="mt-1 text-sm text-muted-foreground">&ldquo;{r.reason}&rdquo;</p>}
      {r.balance && !r.balance.unlimited && year && (
        <p className={`mt-2 text-sm ${r.balance.over_balance ? "text-destructive" : "text-muted-foreground"}`}>
          Balance {year.label}: {dayNum(year.remaining_before)} left, {dayNum(year.remaining_after)} after this{r.balance.over_balance ? ". Over the balance: only HR can approve it." : ""}
        </p>
      )}
      {r.wfh_check && r.wfh_check.months.map((m) => (
        <p key={m.month} className={`mt-2 text-sm ${m.over ? "text-destructive" : "text-muted-foreground"}`}>
          {m.label}: {m.used_before + m.days} {m.limit ? `of ${m.limit} allowed` : "(no limit)"}{m.over ? ". Over the monthly limit: only HR can approve it." : ""}
        </p>
      ))}
      {(r.balance?.conflict || r.wfh_check?.conflict) && <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {r.balance?.conflict ?? r.wfh_check?.conflict}</p>}
      {r.status !== "pending" && (
        <p className="mt-2 text-sm text-muted-foreground">{decisionLine(r)}{r.decision_note ? ` “${r.decision_note}”` : ""}</p>
      )}
      {r.status === "pending" && r.can_decide && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button className="h-10" onClick={() => onDecide("approve")}>Approve</Button>
          <Button variant="outline" className="h-10" onClick={() => onDecide("reject")}>Reject</Button>
        </div>
      )}
    </m.li>
  );
}

function ApproveDialog({ r, isHr, onClose }: { r: RequestOut; isHr: boolean; onClose: () => void }) {
  const approve = useApprove();
  const [note, setNote] = useState("");
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const needsOver = Boolean(r.balance?.over_balance || r.wfh_check?.over_limit);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = approveSchema.safeParse({ note });
    if (!parsed.success) return setProblem(parsed.error.issues[0].message);
    try {
      await approve.mutateAsync({ id: r.id, allow_over_balance: over, note: parsed.data.note || null });
      toast.success(r.kind === "leave" ? "Approved: the leave is recorded" : r.kind === "wfh" ? "Approved: the work from home is recorded" : "Approved: the last working day is changed");
      onClose();
    } catch (err) {
      setProblem((err as Error).message);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Approve {r.employee_name}&apos;s request?</DialogTitle>
          <DialogDescription>{r.kind === "leave" ? "The leave is recorded and comes off their balance." : r.kind === "wfh" ? "The days are recorded as work from home." : "Their last working day moves to the new date, and the change is kept in their notice history."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={problem} />
          {needsOver && isHr && (
            <label className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <Checkbox checked={over} onCheckedChange={(v) => setOver(Boolean(v))} aria-label={`Approve even though it is over the ${r.kind === "wfh" ? "monthly limit" : "balance"}`} className="mt-0.5" />
              <span><b>Approve even though it is over the {r.kind === "wfh" ? "monthly limit" : "balance"}</b><span className="block text-muted-foreground">It will be marked &quot;Over balance&quot;.</span></span>
            </label>
          )}
          <Field id="a-note" label="Note for the employee (optional)"><Input id="a-note" className="h-10" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={approve.isPending || (needsOver && isHr && !over)}>{approve.isPending ? "Approving…" : "Approve"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({ r, onClose }: { r: RequestOut; onClose: () => void }) {
  const reject = useReject();
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = rejectSchema.safeParse({ note });
    if (!parsed.success) return setProblem(parsed.error.issues[0].message);
    try {
      await reject.mutateAsync({ id: r.id, note: parsed.data.note });
      toast.success("Request rejected");
      onClose();
    } catch (err) {
      setProblem((err as Error).message);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Reject {r.employee_name}&apos;s request?</DialogTitle><DialogDescription>They will see your reason.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={problem} />
          <Field id="r-note" label="Reason"><Input id="r-note" className="h-10" maxLength={300} placeholder="e.g. Release week, please pick another date" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="destructive" className="h-10" disabled={reject.isPending}>{reject.isPending ? "Rejecting…" : "Reject"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
