"use client";

import { format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { AnimatedNumber } from "@/components/animated-number";
import { useMe } from "@/components/shell/me-context";
import { Meter } from "@/components/ui/meter";
import { toneForUsage } from "@/lib/meter";
import { REVEAL, stagger } from "@/lib/reveal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/features/candidates/pagination-bar";
import type { WfhOut } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { EmployeePicker } from "./employee-picker";
import { Field } from "./fields";
import { dateSpan } from "./leave-page";
import { dayNum, shiftMonth, thisMonth } from "./leave-schema";
import { useCancelWfh, useMyWfh, useWfhList, useWfhSummary } from "./wfh-queries";

const monthTitle = (month: string) => format(parseISO(`${month}-01`), "MMMM yyyy");

export function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button variant="outline" className="h-10 px-3" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}><ChevronLeft /></Button>
      <h2 className="text-lg font-semibold" aria-live="polite">{monthTitle(month)}</h2>
      <Button variant="outline" className="h-10 px-3" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}><ChevronRight /></Button>
    </div>
  );
}

function Usage({ used, limit }: { used: number; limit: number }) {
  const tone = toneForUsage(used, limit);
  return (
    <div>
      {limit > 0 && <Meter value={limit > 0 ? used / limit : 0} tone={tone} label={`${dayNum(used)} of ${limit} days used`} />}
      <p className={cn(limit > 0 && "mt-1.5", "text-sm", tone === "over" ? "text-destructive" : tone === "warn" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
        <b className="text-foreground"><AnimatedNumber value={used} format={dayNum} /></b> {used === 1 ? "day" : "days"} {limit > 0 ? `of ${limit} allowed this month` : "this month (no limit)"}
      </p>
    </div>
  );
}

function WfhRows({ rows, onCancel, showWho }: { rows: WfhOut[]; onCancel?: (r: WfhOut) => void; showWho: boolean }) {
  return (
    <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
      {rows.map((r, i) => (
        <li key={r.id} style={stagger(i)} className={cn(REVEAL, "flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4", r.status === "cancelled" && "opacity-60")}>
          <div className="min-w-0">
            <div className="font-medium">{showWho ? `${r.employee_name ?? "Former employee"} · ` : ""}{dayNum(r.days)} {r.days === 1 ? "day" : "days"}</div>
            <div className="text-sm text-muted-foreground">{dateSpan(r)}</div>
            {r.approved_by_name && <div className="text-xs text-muted-foreground">Approved by {r.approved_by_name}</div>}
          </div>
          <div className="flex items-center gap-2">
            {r.status === "cancelled" ? <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge> : r.over_limit ? <Badge variant="destructive">Over the limit</Badge> : <Badge variant="success">Recorded</Badge>}
            {onCancel && r.status === "recorded" && <Button variant="outline" className="h-10" onClick={() => onCancel(r)} aria-label={`Cancel ${r.employee_name ?? ""} ${r.start_date}`.trim()}>Cancel</Button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Failed({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <p>{message}</p><Button variant="outline" className="mt-3 h-10" onClick={retry}>Try again</Button>
    </div>
  );
}

// ---------- the employee's own month ----------

export function MyWfhPage() {
  const [q, setQ] = useQueryStates({ month: parseAsString.withDefault(thisMonth()) }, { history: "replace", clearOnDefault: true });
  const mine = useMyWfh(q.month);
  const d = mine.data;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Work from home</h1>
          <p className="text-sm text-muted-foreground">Your days, and what is left of this month&apos;s allowance.</p>
        </div>
        {d?.enabled && <Link href="/people/me/wfh/new" className={buttonVariants({ className: "h-10 shrink-0" })}><Plus /> Request</Link>}
      </div>
      <div className="mt-4"><MonthNav month={q.month} onChange={(month) => setQ({ month: month === thisMonth() ? null : month })} /></div>
      {d && !d.enabled && <p className="mt-4 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Work from home is not switched on for your company.</p>}
      <div className="mt-4 rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4">{d ? <Usage used={d.used} limit={d.limit} /> : <Skeleton className="h-10 w-full" />}</div>
      <div className="mt-4">
        {mine.isError && !d ? <Failed message={mine.error.message} retry={() => mine.refetch()} /> : !d ? <Skeleton className="h-24 w-full" /> :
          d.items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No work from home recorded for {monthTitle(q.month)}.</p> : <WfhRows rows={d.items} showWho={false} />}
      </div>
    </div>
  );
}

// ---------- HR and managers ----------

const VIEWS = ["who", "people", "records"] as const;
const VIEW_LABEL = { who: "Who is out", people: "By person", records: "Records" } as const;
const parsers = {
  month: parseAsString.withDefault(thisMonth()),
  view: parseAsStringLiteral(VIEWS).withDefault("who"),
  employee_id: parseAsString.withDefault(""),
  page: parseAsInteger.withDefault(1),
};

export function WfhPage() {
  const me = useMe();
  const isHr = me.role === "admin";
  const [f, setF] = useQueryStates(parsers, { history: "replace", clearOnDefault: true });
  const summary = useWfhSummary(f.month);
  const list = useWfhList(f.month, f.employee_id, f.page);
  const [cancelling, setCancelling] = useState<WfhOut | null>(null);
  const s = summary.data;
  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{isHr ? "Work from home" : "Team work from home"}</h1>
          <p className="text-sm text-muted-foreground">{isHr ? "Everyone's days, by month." : "Your team's days, by month."}{s && s.limit > 0 ? ` Allowance: ${s.limit} days a month.` : ""}</p>
        </div>
        {isHr && <Link href="/people/wfh/new" className={buttonVariants({ className: "h-10 shrink-0" })}><Plus /> Record</Link>}
      </div>
      <div className="mt-4"><MonthNav month={f.month} onChange={(month) => setF({ month: month === thisMonth() ? null : month, page: 1 })} /></div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="View">
        {VIEWS.map((v) => <Button key={v} variant={f.view === v ? "default" : "outline"} className="h-10" aria-pressed={f.view === v} onClick={() => setF({ view: v, page: 1 })}>{VIEW_LABEL[v]}</Button>)}
      </div>

      <div className="mt-4">
        {f.view !== "records" ? (
          summary.isError && !s ? <Failed message={summary.error.message} retry={() => summary.refetch()} /> : !s ? <Skeleton className="h-40 w-full" /> :
          s.total_days === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Nobody worked from home in {monthTitle(f.month)}.</p> :
          f.view === "who" ? (
            <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
              {s.days.map((day) => (
                <li key={day.date} className="p-3 sm:p-4">
                  <div className="text-sm font-medium">{format(parseISO(day.date), "EEEE, d MMMM")}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {day.people.map((p) => <Badge key={p.employee_id} variant="secondary">{p.name}{p.part === "first_half" ? " (first half)" : p.part === "second_half" ? " (second half)" : ""}</Badge>)}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
              {s.people.map((p) => (
                <li key={p.employee_id} className="flex items-center justify-between gap-3 p-3 sm:p-4">
                  <span className="font-medium">{p.name}</span>
                  <span className={cn("text-sm tabular-nums", s.limit > 0 && p.days > s.limit ? "text-destructive" : "text-muted-foreground")}>
                    <b className="text-foreground">{dayNum(p.days)}</b> {s.limit > 0 ? `of ${s.limit}` : p.days === 1 ? "day" : "days"}
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : (
          <>
            {isHr && (
              <div className="mb-3 max-w-sm">
                <label htmlFor="wfh-who" className="mb-1.5 block text-sm font-medium">Employee</label>
                <EmployeePicker id="wfh-who" value={f.employee_id} onChange={(id) => setF({ employee_id: id || null, page: 1 })} optional placeholder="Anyone" />
              </div>
            )}
            {list.isError && !list.data ? <Failed message={list.error.message} retry={() => list.refetch()} /> : !list.data ? <Skeleton className="h-40 w-full" /> :
              list.data.items.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No records for {monthTitle(f.month)}.</p> :
              <WfhRows rows={list.data.items} showWho onCancel={isHr ? setCancelling : undefined} />}
            {list.data && list.data.total > 0 && <PaginationBar page={f.page} total={list.data.total} pageSize={25} busy={list.isFetching} onPage={(page) => setF({ page })} />}
          </>
        )}
      </div>
      {cancelling && <CancelDialog record={cancelling} onClose={() => setCancelling(null)} />}
    </div>
  );
}

function CancelDialog({ record, onClose }: { record: WfhOut; onClose: () => void }) {
  const cancel = useCancelWfh();
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Cancel this work from home?</DialogTitle>
          <DialogDescription>{record.employee_name}: {dateSpan(record)}. The days stop counting towards their month.</DialogDescription>
        </DialogHeader>
        <Field id="wc-reason" label="Why? (optional)"><Input id="wc-reason" className="h-10" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="h-10" onClick={onClose}>Keep it</Button>
          <Button variant="destructive" className="h-10" disabled={cancel.isPending}
            onClick={async () => { try { await cancel.mutateAsync({ id: record.id, reason: reason.trim() || null }); toast.success("Cancelled"); onClose(); } catch (e) { toast.error((e as Error).message); } }}>
            Cancel work from home
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
