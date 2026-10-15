"use client";

import { format, parseISO } from "date-fns";
import { CalendarOff, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { parseAsInteger, parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs";
import { useState } from "react";

import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { REVEAL, stagger } from "@/lib/reveal";
import { PaginationBar } from "@/features/candidates/pagination-bar";
import type { EmployeeOut, LeaveOut } from "@/lib/api/types";

import { EmployeeAvatar } from "./employee-avatar";
import { Field, ServerError } from "./fields";
import { Meter } from "./employee-panels";
import { dateSpan } from "./leave-page";
import { LEAVE_PAGE_SIZE, dayNum, noticeRequestSchema } from "./leave-schema";
import { useRequestNoticeChange } from "./request-queries";
import { ExportMenu } from "./export-menu";
import { useMyBalances, useMyHolidays, useMyLeave, useMyPolicy, useMyProfile } from "./self-queries";
import { formatDate } from "./ui-bits";
import { currentYear } from "./years";

const card = "rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4 sm:p-5";

function LeaveRows({ rows }: { rows: LeaveOut[] }) {
  return (
    <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
      {rows.map((r, i) => (
        <li key={r.id} style={stagger(i)} className={`${REVEAL} flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4 ${r.status === "cancelled" ? "opacity-60" : ""}`}>
          <div className="min-w-0">
            <div className="font-medium">{r.type_name} <span className="font-normal text-muted-foreground">· {dayNum(r.days)} {r.days === 1 ? "day" : "days"}</span></div>
            <div className="text-sm text-muted-foreground">{dateSpan(r)}</div>
            {r.approved_by_name && <div className="text-xs text-muted-foreground">Approved by {r.approved_by_name}</div>}
          </div>
          {r.status === "cancelled" ? <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge> : r.over_balance ? <Badge variant="destructive">Over balance</Badge> : <Badge variant="success">Recorded</Badge>}
        </li>
      ))}
    </ul>
  );
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <p>{message}</p>
      <Button variant="outline" className="mt-3 h-10" onClick={retry}>Try again</Button>
    </div>
  );
}

// ---------- overview ----------

export function MyOverviewPage() {
  const profile = useMyProfile();
  const [year, setYear] = useState<number | null>(null);
  const balances = useMyBalances(year);
  const recent = useMyLeave(1, "recorded");
  const policyForButton = useMyPolicy();
  const e = profile.data;
  const b = balances.data;
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      {profile.isError && !e ? <LoadError message={profile.error.message} retry={() => profile.refetch()} /> : !e ? <Skeleton className="h-20 w-full" /> : (
        <div className="flex items-center gap-4">
          <EmployeeAvatar id={e.id} name={e.name} className="size-16" />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold">{e.name}</h1>
            <p className="text-sm text-muted-foreground">{[e.designation, e.department].filter(Boolean).join(" · ") || e.employee_no} · Joined {formatDate(e.joining_date)}{e.manager_name ? ` · Reports to ${e.manager_name}` : ""}</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/people/me/requests/new" className={buttonVariants({ className: "h-10" })}>Request leave</Link>
        {policyForButton.data?.wfh_enabled && <Link href="/people/me/wfh/new" className={buttonVariants({ variant: "outline", className: "h-10" })}>Request work from home</Link>}
        <Link href="/people/me/requests" className={buttonVariants({ variant: "outline", className: "h-10" })}>My requests</Link>
      </div>

      <section className={`${card} ${REVEAL}`} style={stagger(1)} aria-labelledby="my-bal">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="my-bal" className="font-medium">My leave balance</h2>
          <div className="flex items-center gap-1">
            <Button variant="outline" className="h-10 px-3" aria-label="Previous leave year" disabled={!b} onClick={() => b && setYear(b.year - 1)}><ChevronLeft /></Button>
            <span className="min-w-20 text-center text-sm tabular-nums" aria-live="polite">{b?.label ?? "…"}</span>
            <Button variant="outline" className="h-10 px-3" aria-label="Next leave year" disabled={!b} onClick={() => b && setYear(b.year + 1)}><ChevronRight /></Button>
          </div>
        </div>
        {b && <p className="mt-1 text-xs text-muted-foreground">{formatDate(b.starts)} to {formatDate(b.ends)}</p>}
        {balances.isError && !b ? <p role="alert" className="mt-3 text-sm text-destructive">{balances.error.message}</p> : !b ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
        ) : (
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {b.types.map((row) => (
              <li key={row.type_id}>
                <div className="mb-1 flex items-center gap-2 text-sm font-medium">{row.name}{!row.paid && <Badge variant="secondary">Unpaid</Badge>}</div>
                <Meter row={row} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {e && <MyStatus employee={e} />}

      <section className={REVEAL} style={stagger(3)} aria-labelledby="my-recent">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="my-recent" className="font-medium">Recent leave</h2>
          <Link href="/people/me/leave" className={buttonVariants({ variant: "ghost", className: "h-10" })}>See all</Link>
        </div>
        {recent.isError && !recent.data ? <LoadError message={recent.error.message} retry={() => recent.refetch()} /> : !recent.data ? <Skeleton className="h-16 w-full" /> :
          recent.data.items.length === 0 ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No leave recorded yet.</p> : <LeaveRows rows={recent.data.items.slice(0, 5)} />}
      </section>
    </div>
  );
}

/** Probation and notice, as information only: HR changes them. */
function MyStatus({ employee }: { employee: EmployeeOut }) {
  const policy = useMyPolicy();
  const [asking, setAsking] = useState(false);
  const p = employee.probation;
  const n = employee.notice;
  const period = (x: { amount: number; unit: string }) => `${x.amount} ${x.unit === "months" ? (x.amount === 1 ? "month" : "months") : x.amount === 1 ? "day" : "days"}`;
  return (
    <div className={`${REVEAL} grid gap-4 sm:grid-cols-2`} style={stagger(2)}>
      <section className={card} aria-labelledby="my-prob">
        <div className="flex items-center justify-between gap-2">
          <h2 id="my-prob" className="font-medium">Probation</h2>
          <Badge variant={p.status === "confirmed" ? "success" : p.status === "review_due" ? "warning" : "info"}>{p.status === "confirmed" ? "Confirmed" : p.status === "review_due" ? "Review pending" : "On probation"}</Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {p.status === "confirmed" ? (p.confirmed_on ? `Confirmed on ${formatDate(p.confirmed_on)}.` : "You are confirmed.") : p.status === "review_due" ? `Probation ended on ${formatDate(p.end_date)}. HR will confirm you soon.` : `Ends on ${formatDate(p.end_date)}.`}
        </p>
        {p.extensions.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Extended {p.extensions.length} {p.extensions.length === 1 ? "time" : "times"}.</p>}
      </section>
      <section className={card} aria-labelledby="my-notice">
        <div className="flex items-center justify-between gap-2">
          <h2 id="my-notice" className="font-medium">Notice period</h2>
          {n && <Badge variant="warning">Serving notice</Badge>}
        </div>
        {n ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">Your last working day is <b className="text-foreground">{formatDate(n.last_working_day)}</b>.</p>
            <Button variant="outline" className="mt-3 h-10" onClick={() => setAsking(true)}>Ask to change it</Button>
            {asking && <NoticeChangeDialog current={n.last_working_day} onClose={() => setAsking(false)} />}
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            {policy.data ? `If you resign, your notice period is ${p.status === "confirmed" ? period(policy.data.notice_period) : `${period(policy.data.probation_notice_period)} while on probation, then ${period(policy.data.notice_period)}`}.` : " "}
          </p>
        )}
      </section>
    </div>
  );
}

// ---------- leave history ----------

const sp = { page: parseAsInteger.withDefault(1), status: parseAsStringLiteral(["recorded", "cancelled"] as const) };

export function MyLeavePage() {
  const [f, setF] = useQueryStates(sp, { history: "replace", clearOnDefault: true });
  const list = useMyLeave(f.page, f.status ?? "");
  const rows = list.data?.items;
  const total = list.data?.total ?? 0;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex items-start justify-between gap-4">
        <div>
        <h1 className="text-xl font-semibold">Leave history</h1>
        <p className="text-sm text-muted-foreground">{list.data ? `${total} ${total === 1 ? "record" : "records"}` : " "}</p>
        </div>
        {total > 0 && <ExportMenu sets={[{ label: "My leave", path: "/people/me/leave/export" }]} />}
      </div>
      <div className="mt-3 flex gap-2" role="group" aria-label="Show">
        {([[null, "All"], ["recorded", "Recorded"], ["cancelled", "Cancelled"]] as const).map(([value, label]) => (
          <Button key={label} variant={f.status === value ? "default" : "outline"} className="h-10" aria-pressed={f.status === value} onClick={() => setF({ status: value, page: 1 })}>{label}</Button>
        ))}
      </div>
      <div className="mt-4">
        {list.isError && !rows ? <LoadError message={list.error.message} retry={() => list.refetch()} /> : !rows ? (
          <div className="space-y-2" aria-busy="true">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : rows.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No leave to show.</p> : <LeaveRows rows={rows} />}
      </div>
      {rows && total > 0 && <PaginationBar page={f.page} total={total} pageSize={LEAVE_PAGE_SIZE} busy={list.isFetching} onPage={(page) => setF({ page })} />}
    </div>
  );
}

// ---------- holidays ----------

export function MyHolidaysPage() {
  const [yearParam, setYearParam] = useQueryState("year", parseAsInteger.withOptions({ history: "replace", clearOnDefault: true }));
  const year = yearParam ?? currentYear();
  const list = useMyHolidays(year);
  const go = (y: number) => setYearParam(y === currentYear() ? null : y);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="text-xl font-semibold">Holidays</h1>
      <p className="text-sm text-muted-foreground">Leave is not counted on these days.</p>
      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="outline" className="h-10 px-3" aria-label="Previous year" onClick={() => go(year - 1)} disabled={year <= 1971}><ChevronLeft /></Button>
        <h2 className="text-lg font-semibold tabular-nums" aria-live="polite">{year}</h2>
        <Button variant="outline" className="h-10 px-3" aria-label="Next year" onClick={() => go(year + 1)} disabled={year >= 2199}><ChevronRight /></Button>
      </div>
      <div className="mt-4">
        {list.isError && !list.data ? <LoadError message={list.error.message} retry={() => list.refetch()} /> : !list.data ? <Skeleton className="h-40 w-full" /> : list.data.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <CalendarOff className="mx-auto size-6 text-muted-foreground" aria-hidden />
            <p className="mt-2 font-medium">No holidays listed for {year}</p>
          </div>
        ) : (
          <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
            {list.data.map((h) => (
              <li key={h.id} style={stagger(0)} className={`${REVEAL} p-3 sm:p-4`}>
                <div className="font-medium">{h.name}</div>
                <div className="text-sm text-muted-foreground">{format(parseISO(h.date), "EEEE, d MMMM")}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}



function NoticeChangeDialog({ current, onClose }: { current: string; onClose: () => void }) {
  const ask = useRequestNoticeChange();
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = noticeRequestSchema.safeParse({ last_working_day: day, reason });
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    try {
      await ask.mutateAsync(parsed.data);
      toast.success("Request sent");
      onClose();
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Ask to change your last working day</DialogTitle><DialogDescription>It is now {formatDate(current)}. Your manager or HR will decide. You can follow it under My requests.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={errors.server ?? null} />
          <Field id="nr-day" label="New last working day" error={errors.last_working_day}><Input id="nr-day" type="date" className="h-10" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
          <Field id="nr-reason" label="Why" error={errors.reason}><Input id="nr-reason" className="h-10" maxLength={300} placeholder="e.g. To finish a handover" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={ask.isPending}>{ask.isPending ? "Sending…" : "Send request"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
