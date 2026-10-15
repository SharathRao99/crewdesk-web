"use client";

import { Check, ChevronLeft, ChevronRight, Copy, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { AnimatedNumber } from "@/components/animated-number";
import { Badge } from "@/components/ui/badge";
import { Meter as Meter2 } from "@/components/ui/meter";
import { toneForRemaining } from "@/lib/meter";
import { REVEAL, stagger } from "@/lib/reveal";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { BalanceRow, EmployeeOut } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { Field, ServerError } from "./fields";
import { ExportMenu } from "./export-menu";
import { useAdjust, useBalances, useDisableLogin, useLifecycle, useLoginLink } from "./leave-queries";
import { adjustmentFormSchema, confirmSchema, dayNum, noticeAdjustSchema, noticeGiveSchema, probationExtendSchema } from "./leave-schema";
import { formatDate } from "./ui-bits";

/** Balances, probation and notice for one employee, shown above the edit form. */
export function EmployeePanels({ employee }: { employee: EmployeeOut }) {
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2"><BalancesCard employee={employee} /></div>
      <ProbationCard employee={employee} />
      <NoticeCard employee={employee} />
      <LoginCard employee={employee} />
    </div>
  );
}

const card = "rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4 sm:p-5";

// ---------- balances ----------

export function Meter({ row }: { row: BalanceRow }) {
  if (row.entitlement == null || row.remaining == null) {
    return <p className="text-sm text-muted-foreground"><AnimatedNumber value={row.used} format={dayNum} /> used · no limit</p>;
  }
  const total = row.entitlement + row.carried_in + row.adjusted;
  const tone = toneForRemaining(row.remaining, total);
  const over = tone === "over";
  // The bar shows what is left, like a battery: full at the start of the year, shrinking as days are used, amber when
  // a quarter is left, and red once overdrawn.
  return (
    <div>
      <Meter2 value={over ? 1 : total > 0 ? row.remaining / total : 0} tone={tone} label={`${dayNum(row.remaining)} of ${dayNum(total)} days left`} />
      <p className={cn("mt-1.5 text-sm", over ? "text-destructive" : tone === "warn" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
        <b className="text-foreground"><AnimatedNumber value={row.remaining} format={dayNum} /></b> left of {dayNum(total)}
        {(row.carried_in !== 0 || row.adjusted !== 0) && <span className="text-xs"> ({dayNum(row.entitlement)} + {dayNum(row.carried_in)} carried{row.adjusted !== 0 ? ` ${row.adjusted > 0 ? "+" : ""}${dayNum(row.adjusted)} adjusted` : ""})</span>}
      </p>
    </div>
  );
}

function BalancesCard({ employee }: { employee: EmployeeOut }) {
  const [year, setYear] = useState<number | null>(null);
  const balances = useBalances(employee.id, year);
  const [adjusting, setAdjusting] = useState(false);
  const data = balances.data;
  const joinedYear = Number(employee.joining_date.slice(0, 4));
  return (
    <section className={card} aria-labelledby="bal-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bal-h" className="font-medium">Leave balance</h2>
        <div className="flex items-center gap-1">
          <Button variant="outline" className="h-10 px-3" aria-label="Previous leave year" disabled={!data || data.year <= joinedYear - 1} onClick={() => data && setYear(data.year - 1)}><ChevronLeft /></Button>
          <span className="min-w-20 text-center text-sm tabular-nums" aria-live="polite">{data?.label ?? "…"}</span>
          <Button variant="outline" className="h-10 px-3" aria-label="Next leave year" disabled={!data} onClick={() => data && setYear(data.year + 1)}><ChevronRight /></Button>
        </div>
      </div>
      {data && <p className="mt-1 text-xs text-muted-foreground">{formatDate(data.starts)} to {formatDate(data.ends)}</p>}
      {balances.isError && !data ? (
        <p role="alert" className="mt-3 text-sm text-destructive">{balances.error.message}</p>
      ) : !data ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
      ) : (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.types.map((row, i) => (
            <li key={row.type_id} className={cn(REVEAL, !row.active && "opacity-60")} style={stagger(i)}>
              <div className="mb-1 flex items-center gap-2 text-sm font-medium">{row.name}{!row.paid && <Badge variant="secondary">Unpaid</Badge>}</div>
              <Meter row={row} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {employee.status === "active" && <Link href={`/people/leave/new?employee=${employee.id}`} className={buttonVariants({ className: "h-10" })}><Plus /> Record leave</Link>}
        <Link href={`/people/leave?employee_id=${employee.id}`} className={buttonVariants({ variant: "outline", className: "h-10" })}>See their leave</Link>
        <Link href={`/people/wfh?view=records&employee_id=${employee.id}`} className={buttonVariants({ variant: "outline", className: "h-10" })}>Their work from home</Link>
        <Button variant="outline" className="h-10" onClick={() => setAdjusting(true)}>Adjust balance</Button>
        <ExportMenu sets={[{ label: `${employee.name}'s leave`, path: "/people/leave/export", params: { employee_id: employee.id } }]} />
      </div>
      {adjusting && data && <AdjustDialog employee={employee} rows={data.types} defaultYear={data.year} onClose={() => setAdjusting(false)} />}
    </section>
  );
}

function AdjustDialog({ employee, rows, defaultYear, onClose }: { employee: EmployeeOut; rows: BalanceRow[]; defaultYear: number; onClose: () => void }) {
  const adjust = useAdjust(employee.id);
  const limited = rows.filter((r) => r.entitlement !== null && r.active);
  const [typeId, setTypeId] = useState(limited[0]?.type_id ?? "");
  const [year, setYear] = useState(String(defaultYear));
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = adjustmentFormSchema.safeParse({ type_id: typeId, year, days, reason });
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    try {
      await adjust.mutateAsync({ type_id: parsed.data.type_id, year: Number(parsed.data.year), days: Number(parsed.data.days), reason: parsed.data.reason });
      toast.success("Balance adjusted");
      onClose();
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  const items = limited.map((r) => ({ value: r.type_id, label: r.name }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Adjust {employee.name}&apos;s balance</DialogTitle><DialogDescription>Add or take away days, with a reason. It is kept on record.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={errors.server ?? null} />
          <Field id="a-type" label="Leave type" error={errors.type_id}>
            <Select value={typeId || null} items={items} onValueChange={(v) => setTypeId(v ?? "")}>
              <SelectTrigger id="a-type" aria-label="Leave type" className="h-10 w-full"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{items.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="a-year" label="Leave year (start)" error={errors.year}><Input id="a-year" inputMode="numeric" className="h-10" value={year} onChange={(e) => setYear(e.target.value)} /></Field>
            <Field id="a-days" label="Days (+ or -)" error={errors.days}><Input id="a-days" inputMode="decimal" className="h-10" placeholder="2 or -1.5" value={days} onChange={(e) => setDays(e.target.value)} /></Field>
          </div>
          <Field id="a-reason" label="Reason" error={errors.reason}><Input id="a-reason" className="h-10" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={adjust.isPending}>{adjust.isPending ? "Saving…" : "Adjust"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- probation ----------

const PROBATION_LABEL: Record<string, { text: string; variant: "info" | "success" | "warning" }> = {
  on_probation: { text: "On probation", variant: "info" },
  review_due: { text: "Review due", variant: "warning" },
  confirmed: { text: "Confirmed", variant: "success" },
};

function ProbationCard({ employee }: { employee: EmployeeOut }) {
  const p = employee.probation;
  const [dialog, setDialog] = useState<"extend" | "confirm" | null>(null);
  const label = PROBATION_LABEL[p.status] ?? PROBATION_LABEL.confirmed;
  return (
    <section className={card} aria-labelledby="prob-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="prob-h" className="font-medium">Probation</h2>
        <Badge variant={label.variant}>{label.text}</Badge>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {p.status === "confirmed"
          ? p.confirmed_on ? `Confirmed on ${formatDate(p.confirmed_on)}.` : "Confirmed."
          : p.status === "review_due" ? `Probation ended on ${formatDate(p.end_date)}. Confirm them or extend it.`
          : `Ends on ${formatDate(p.end_date)}.`}
      </p>
      {p.extensions.length > 0 && (
        <ul className="mt-3 space-y-1 border-l-2 pl-3 text-sm">
          {p.extensions.map((x, i) => <li key={i}><span className="font-medium">Extended to {formatDate(x.to_date)}</span> <span className="text-muted-foreground">(was {formatDate(x.from_date)}): {x.reason}</span></li>)}
        </ul>
      )}
      {p.status !== "confirmed" && employee.status === "active" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button className="h-10" onClick={() => setDialog("confirm")}>Confirm employee</Button>
          <Button variant="outline" className="h-10" onClick={() => setDialog("extend")}>Extend probation</Button>
        </div>
      )}
      {dialog === "extend" && <ExtendDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === "confirm" && <ConfirmDialog employee={employee} onClose={() => setDialog(null)} />}
    </section>
  );
}

function ExtendDialog({ employee, onClose }: { employee: EmployeeOut; onClose: () => void }) {
  const { extendProbation } = useLifecycle(employee.id);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = probationExtendSchema.safeParse({ new_end_date: date, reason });
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    try {
      await extendProbation.mutateAsync(parsed.data);
      toast.success("Probation extended");
      onClose();
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Extend probation</DialogTitle><DialogDescription>Currently ends on {formatDate(employee.probation.end_date)}. The reason is kept on record.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={errors.server ?? null} />
          <Field id="p-date" label="New end date" error={errors.new_end_date}><Input id="p-date" type="date" className="h-10" min={employee.probation.end_date} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field id="p-reason" label="Reason" error={errors.reason}><Input id="p-reason" className="h-10" maxLength={300} placeholder="e.g. Performance needs improving" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={extendProbation.isPending}>{extendProbation.isPending ? "Saving…" : "Extend"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmDialog({ employee, onClose }: { employee: EmployeeOut; onClose: () => void }) {
  const { confirm } = useLifecycle(employee.id);
  const [date, setDate] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = confirmSchema.safeParse({ confirmed_on: date });
    if (!parsed.success) return setProblem(parsed.error.issues[0].message);
    try {
      await confirm.mutateAsync(parsed.data.confirmed_on || null);
      toast.success(`${employee.name} confirmed`);
      onClose();
    } catch (err) {
      setProblem((err as Error).message);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Confirm {employee.name}</DialogTitle><DialogDescription>Ends probation. From then on the normal notice period applies.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={problem} />
          <Field id="c-date" label="Confirmed on" hint="Leave empty for today."><Input id="c-date" type="date" className="h-10" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={confirm.isPending}>{confirm.isPending ? "Saving…" : "Confirm"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- notice ----------

function NoticeCard({ employee }: { employee: EmployeeOut }) {
  const n = employee.notice;
  const [dialog, setDialog] = useState<"give" | "adjust" | "withdraw" | null>(null);
  return (
    <section className={card} aria-labelledby="notice-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="notice-h" className="font-medium">Notice period</h2>
        {n && <Badge variant="warning">Serving notice</Badge>}
      </div>
      {!n ? (
        <>
          <p className="mt-2 text-sm text-muted-foreground">No notice recorded. When someone resigns, record the date: the last working day is worked out from your company&apos;s notice rules.</p>
          {employee.status === "active" && <Button variant="outline" className="mt-4 h-10" onClick={() => setDialog("give")}>Record notice</Button>}
        </>
      ) : (
        <>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Given on</dt><dd>{formatDate(n.given_on)}</dd>
            <dt className="text-muted-foreground">Last working day</dt><dd className="font-medium">{formatDate(n.last_working_day)}</dd>
            <dt className="text-muted-foreground">Rule used</dt><dd>{n.basis === "probation" ? "Probation notice" : "Standard notice"}</dd>
          </dl>
          {n.note && <p className="mt-2 text-sm text-muted-foreground">{n.note}</p>}
          {n.adjustments.length > 0 && (
            <ul className="mt-3 space-y-1 border-l-2 pl-3 text-sm">
              {n.adjustments.map((a, i) => (
                <li key={i}><span className="font-medium">Moved to {formatDate(a.to_date)}</span> <span className="text-muted-foreground">(was {formatDate(a.from_date)}, asked by {a.requested_by === "employee" ? "the employee" : "the company"}): {a.reason}</span></li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" className="h-10" onClick={() => setDialog("adjust")}>Change last day</Button>
            <Button variant="ghost" className="h-10" onClick={() => setDialog("withdraw")}>Withdraw notice</Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">After the last working day, set their status to Inactive in the form below.</p>
        </>
      )}
      {dialog === "give" && <GiveNoticeDialog employee={employee} onClose={() => setDialog(null)} />}
      {dialog === "adjust" && n && <AdjustNoticeDialog employee={employee} current={n.last_working_day} onClose={() => setDialog(null)} />}
      {dialog === "withdraw" && <WithdrawDialog employee={employee} onClose={() => setDialog(null)} />}
    </section>
  );
}

function GiveNoticeDialog({ employee, onClose }: { employee: EmployeeOut; onClose: () => void }) {
  const { giveNotice } = useLifecycle(employee.id);
  const [given, setGiven] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = noticeGiveSchema.safeParse({ given_on: given, note });
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    try {
      const updated = await giveNotice.mutateAsync({ given_on: parsed.data.given_on, note: parsed.data.note || null });
      toast.success(`Last working day: ${formatDate(updated.notice!.last_working_day)}`);
      onClose();
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Record notice</DialogTitle>
          <DialogDescription>The last working day is worked out from your company&apos;s rules{employee.probation.status === "confirmed" ? " (standard notice)" : " (the shorter probation notice, as they are not confirmed)"}.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={errors.server ?? null} />
          <Field id="n-date" label="Notice given on" error={errors.given_on}><Input id="n-date" type="date" className="h-10" value={given} onChange={(e) => setGiven(e.target.value)} /></Field>
          <Field id="n-note" label="Note (optional)" error={errors.note}><Input id="n-note" className="h-10" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={giveNotice.isPending}>{giveNotice.isPending ? "Saving…" : "Record notice"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AdjustNoticeDialog({ employee, current, onClose }: { employee: EmployeeOut; current: string; onClose: () => void }) {
  const { adjustNotice } = useLifecycle(employee.id);
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  const [by, setBy] = useState<"employee" | "company">("employee");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = noticeAdjustSchema.safeParse({ last_working_day: day, reason, requested_by: by });
    if (!parsed.success) return setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
    try {
      await adjustNotice.mutateAsync(parsed.data);
      toast.success("Last working day changed");
      onClose();
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Change the last working day</DialogTitle><DialogDescription>Now {formatDate(current)}. Every change is kept with its reason.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={errors.server ?? null} />
          <Field id="na-day" label="New last working day" error={errors.last_working_day}><Input id="na-day" type="date" className="h-10" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Who asked for this?</legend>
            <div role="radiogroup" aria-label="Who asked for this" className="flex gap-2">
              {([["employee", "The employee"], ["company", "The company"]] as const).map(([value, text]) => (
                <button key={value} type="button" role="radio" aria-checked={by === value} onClick={() => setBy(value)}
                  className={cn("min-h-10 flex-1 rounded-full border px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", by === value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>{text}</button>
              ))}
            </div>
          </fieldset>
          <Field id="na-reason" label="Reason" error={errors.reason}><Input id="na-reason" className="h-10" maxLength={300} placeholder="e.g. Asked to finish a handover" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={adjustNotice.isPending}>{adjustNotice.isPending ? "Saving…" : "Change"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function WithdrawDialog({ employee, onClose }: { employee: EmployeeOut; onClose: () => void }) {
  const { withdrawNotice } = useLifecycle(employee.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Withdraw notice?</DialogTitle><DialogDescription>{employee.name} will no longer be serving notice. The notice and its changes are removed from the record.</DialogDescription></DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="h-10" onClick={onClose}>Keep notice</Button>
          <Button variant="destructive" className="h-10" disabled={withdrawNotice.isPending}
            onClick={async () => { try { await withdrawNotice.mutateAsync(); toast.success("Notice withdrawn"); onClose(); } catch (e) { toast.error((e as Error).message); } }}>
            Withdraw notice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- login ----------

const LOGIN_TEXT: Record<string, { label: string; variant: "warning" | "success" | "outline" | "destructive"; help: string }> = {
  none: { label: "No login", variant: "outline", help: "They cannot sign in yet. Create a link and send it to them yourself (there is no email): they open it and choose a password." },
  invited: { label: "Waiting", variant: "warning", help: "A link was created but not used yet. A new link replaces the old one." },
  active: { label: "Can sign in", variant: "success", help: "They sign in with their work email. If they forget their password, create a new link: it resets it." },
  disabled: { label: "Switched off", variant: "destructive", help: "They cannot sign in. Creating a new link turns the login back on." },
};

function LoginCard({ employee }: { employee: EmployeeOut }) {
  const state = employee.login?.state ?? "none";
  const text = LOGIN_TEXT[state] ?? LOGIN_TEXT.none;
  const [link, setLink] = useState<{ url: string; expires: string; name: string } | null>(null);
  const [switching, setSwitching] = useState(false);
  const make = useLoginLink(employee.id);
  const create = async () => {
    try {
      const made = await make.mutateAsync();
      setLink({ url: `${window.location.origin}/join/${made.token}`, expires: made.expires_at, name: made.name });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <section className={card} aria-labelledby="login-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="login-h" className="font-medium">Login</h2>
        <Badge variant={text.variant}>{text.label}</Badge>
      </div>
      {employee.status !== "active" ? (
        <p className="mt-2 text-sm text-muted-foreground">Inactive employees cannot sign in.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">{text.help}</p>
          {state === "active" && employee.login?.last_login && <p className="mt-1 text-xs text-muted-foreground">Last signed in {formatDate(employee.login.last_login.slice(0, 10))}.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button className="h-10" variant={state === "none" ? "default" : "outline"} disabled={make.isPending} onClick={create}>
              {make.isPending ? "Creating…" : state === "none" ? "Create login link" : state === "disabled" ? "Create link and turn login on" : "Create new link"}
            </Button>
            {(state === "active" || state === "invited") && <Button variant="ghost" className="h-10" onClick={() => setSwitching(true)}>Switch off login</Button>}
          </div>
        </>
      )}
      {link && <LinkDialog link={link} onClose={() => setLink(null)} />}
      {switching && <SwitchOffDialog employee={employee} onClose={() => setSwitching(false)} />}
    </section>
  );
}

function LinkDialog({ link, onClose }: { link: { url: string; expires: string; name: string }; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      document.getElementById("login-link")?.focus(); // no clipboard access: select it so it can be copied by hand
      (document.getElementById("login-link") as HTMLInputElement | null)?.select();
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Login link for {link.name}</DialogTitle>
          <DialogDescription>Send this to them yourself (for example in a message). It works once and expires on {formatDate(link.expires.slice(0, 10))}.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input id="login-link" readOnly value={link.url} className="h-10 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Login link" />
          <Button type="button" className="h-10 shrink-0" onClick={copy}>{copied ? <><Check /> Copied</> : <><Copy /> Copy</>}</Button>
        </div>
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <b>This is shown once.</b> Anyone who opens it first can set the password for this account, so send it only to {link.name}. If you lose it, create a new one.
        </p>
        <DialogFooter><Button className="h-10" onClick={onClose}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SwitchOffDialog({ employee, onClose }: { employee: EmployeeOut; onClose: () => void }) {
  const off = useDisableLogin(employee.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Switch off {employee.name}&apos;s login?</DialogTitle><DialogDescription>They are signed out at once and cannot sign in until you create a new link for them.</DialogDescription></DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="h-10" onClick={onClose}>Keep it on</Button>
          <Button variant="destructive" className="h-10" disabled={off.isPending}
            onClick={async () => { try { await off.mutateAsync(); toast.success("Login switched off"); onClose(); } catch (e) { toast.error((e as Error).message); } }}>
            Switch off
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
