"use client";

import { useForm } from "@tanstack/react-form";
import { Pencil, Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { LeaveTypeOut, PolicyOut } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { Field, ServerError, firstError } from "./fields";
import { MONTHS, WEEKDAYS, dayNum, leaveTypeFormSchema, policyFormSchema, type LeaveTypeFormValues, type PolicyFormValues } from "./leave-schema";
import { useCreateLeaveType, useLeaveTypes, usePolicy, useSavePolicy, useUpdateLeaveType } from "./leave-queries";

const UNIT_ITEMS = [{ value: "months", label: "months" }, { value: "days", label: "days" }];

const toForm = (p: PolicyOut): PolicyFormValues => ({
  year_start_month: String(p.year_start_month), weekend_days: p.weekend_days, probation_months: String(p.probation_months),
  notice: { amount: String(p.notice_period.amount), unit: p.notice_period.unit as "months" | "days" },
  probation_notice: { amount: String(p.probation_notice_period.amount), unit: p.probation_notice_period.unit as "months" | "days" },
  prorate_new_joiners: p.prorate_new_joiners, manager_approval: p.manager_approval,
  wfh_enabled: p.wfh_enabled, wfh_monthly_limit: String(p.wfh_monthly_limit),
});

/** The company's own rules (leave year, working week, probation, notice) and its leave types. Everything here is this company's only. */
export function PolicyPage() {
  const policy = usePolicy();
  const types = useLeaveTypes();
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold">Company rules</h1>
        <p className="text-sm text-muted-foreground">These apply to everyone in your company. Changing them affects how new records are counted from now on.</p>
      </div>
      {policy.data ? <RulesForm key={policy.data.updated_at ?? "default"} policy={policy.data} /> : <Skeleton className="h-96 w-full" />}
      <LeaveTypes types={types.data} />
    </div>
  );
}

function RulesForm({ policy }: { policy: PolicyOut }) {
  const save = useSavePolicy();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: toForm(policy),
    validators: { onChange: policyFormSchema, onSubmit: policyFormSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      try {
        await save.mutateAsync({
          year_start_month: Number(value.year_start_month), weekend_days: value.weekend_days, probation_months: Number(value.probation_months),
          notice_period: { amount: Number(value.notice.amount), unit: value.notice.unit },
          probation_notice_period: { amount: Number(value.probation_notice.amount), unit: value.probation_notice.unit },
          prorate_new_joiners: value.prorate_new_joiners, manager_approval: value.manager_approval,
          wfh_enabled: value.wfh_enabled, wfh_monthly_limit: Number(value.wfh_monthly_limit),
        });
        toast.success("Company rules saved");
      } catch (e) {
        setServerError((e as Error).message);
      }
    },
  });

  const periodFields = (name: "notice" | "probation_notice", label: string, hint: string) => (
    <form.Field name={name}>
      {(field) => {
        const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined;
        return (
          <Field id={`${name}-amount`} label={label} hint={hint} error={error}>
            <div className="flex gap-2">
              <Input id={`${name}-amount`} inputMode="numeric" className="h-10 w-24" value={field.state.value.amount} aria-invalid={Boolean(error)}
                onBlur={field.handleBlur} onChange={(e) => field.handleChange({ ...field.state.value, amount: e.target.value })} />
              <Select value={field.state.value.unit} items={UNIT_ITEMS} onValueChange={(v) => field.handleChange({ ...field.state.value, unit: v === "days" ? "days" : "months" })}>
                <SelectTrigger aria-label={`${label} unit`} className="h-10 w-32"><SelectValue /></SelectTrigger>
                <SelectContent>{UNIT_ITEMS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </Field>
        );
      }}
    </form.Field>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="space-y-6">
      <ServerError message={serverError} />

      <section className="space-y-4 rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4 sm:p-5" aria-labelledby="year-h">
        <h2 id="year-h" className="font-medium">Leave year and working week</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <form.Field name="year_start_month">
            {(field) => (
              <Field id="year_start_month" label="Leave year starts in" hint="Balances reset on the 1st of this month.">
                <Select value={field.state.value} items={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} onValueChange={(v) => field.handleChange(v ?? "1")}>
                  <SelectTrigger id="year_start_month" aria-label="Leave year starts in" className="h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )}
          </form.Field>
          <form.Field name="prorate_new_joiners">
            {(field) => (
              <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
                <div>
                  <Label htmlFor="prorate">Prorate for new joiners</Label>
                  <p className="mt-1 text-xs text-muted-foreground">Off: they get the full yearly days. On: only for the months left in their first year.</p>
                </div>
                <Switch id="prorate" checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Prorate for new joiners" />
              </div>
            )}
          </form.Field>
        </div>
        <form.Field name="weekend_days">
          {(field) => {
            const error = firstError(field.state.meta.errors);
            return (
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Weekly off days</legend>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((name, day) => {
                    const on = field.state.value.includes(day);
                    return (
                      <button
                        key={name} type="button" role="checkbox" aria-checked={on}
                        onClick={() => field.handleChange(on ? field.state.value.filter((d) => d !== day) : [...field.state.value, day].sort())}
                        className={cn("min-h-10 rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
                      >
                        {name.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">Leave is not counted on these days (unless a leave type counts weekends).</p>
                {error && <p role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
              </fieldset>
            );
          }}
        </form.Field>
      </section>

      <section className="space-y-4 rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4 sm:p-5" aria-labelledby="prob-h">
        <h2 id="prob-h" className="font-medium">Probation and notice</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <form.Field name="probation_months">
            {(field) => {
              const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined;
              return (
                <Field id="probation_months" label="Probation for new joiners (months)" hint="HR can extend one person's probation later. 0 means no probation." error={error}>
                  <Input id="probation_months" inputMode="numeric" className="h-10 w-32" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>
              );
            }}
          </form.Field>
          <div />
          {periodFields("notice", "Notice period", "For confirmed employees.")}
          {periodFields("probation_notice", "Notice period during probation", "HR can extend it when the employee asks.")}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4 sm:p-5" aria-labelledby="appr-h">
        <h2 id="appr-h" className="font-medium">Approving requests</h2>
        <form.Field name="manager_approval">
          {(field) => (
            <div className="flex items-start justify-between gap-3">
              <div>
                <Label htmlFor="manager-approval">Managers can approve their team&apos;s requests</Label>
                <p className="mt-1 text-xs text-muted-foreground">On: an employee&apos;s reporting manager or HR can approve a leave request, and either one is enough. Off: only HR approves, and employees are told so. Going over a balance is always HR&apos;s decision.</p>
              </div>
              <Switch id="manager-approval" checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Managers can approve their team's requests" />
            </div>
          )}
        </form.Field>
      </section>

      <section className="space-y-4 rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-4 sm:p-5" aria-labelledby="wfh-h">
        <h2 id="wfh-h" className="font-medium">Work from home</h2>
        <form.Field name="wfh_enabled">
          {(field) => (
            <div className="flex items-start justify-between gap-3">
              <div>
                <Label htmlFor="wfh-enabled">Employees can request work from home</Label>
                <p className="mt-1 text-xs text-muted-foreground">Off: the feature is switched off for your company (what is already recorded stays visible). Requests are decided like leave: by the reporting manager or HR.</p>
              </div>
              <Switch id="wfh-enabled" checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Employees can request work from home" />
            </div>
          )}
        </form.Field>
        <form.Field name="wfh_monthly_limit">
          {(field) => {
            const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined;
            return (
              <Field id="wfh_monthly_limit" label="Most work from home days a person can have in a month" hint="0 means no limit. Going past it is for HR to approve, never a manager." error={error}>
                <Input id="wfh_monthly_limit" inputMode="numeric" className="h-10 w-32" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
              </Field>
            );
          }}
        </form.Field>
      </section>

      <div className="flex gap-2">
        <Button type="submit" className="h-11 flex-1 sm:flex-none sm:px-8" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save rules"}</Button>
      </div>
    </form>
  );
}

// ---------- leave types ----------

function LeaveTypes({ types }: { types: LeaveTypeOut[] | undefined }) {
  const [editing, setEditing] = useState<LeaveTypeOut | "new" | null>(null);
  const update = useUpdateLeaveType();
  const setActive = async (t: LeaveTypeOut, active: boolean) => {
    try {
      await update.mutateAsync({ id: t.id, body: { active } });
      toast.success(active ? `${t.name} is back in use` : `${t.name} retired. Past records are kept.`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <section className="space-y-3" aria-labelledby="types-h">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="types-h" className="text-lg font-semibold">Leave types</h2>
          <p className="text-sm text-muted-foreground">Add, change or retire the kinds of leave your company gives.</p>
        </div>
        <Button className="h-10 shrink-0" onClick={() => setEditing("new")}><Plus /> Add leave type</Button>
      </div>
      {!types ? <Skeleton className="h-40 w-full" /> : (
        <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
          {types.map((t) => (
            <li key={t.id} className={cn("flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4", !t.active && "opacity-60")}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t.name}</span>
                  <Badge variant="outline">{t.code}</Badge>
                  {!t.paid && <Badge variant="secondary">Unpaid</Badge>}
                  {!t.active && <Badge variant="outline">Retired</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t.days_per_year === null ? "No limit" : `${dayNum(t.days_per_year)} days a year`}
                  {t.carry_forward_max > 0 && ` · carry forward up to ${dayNum(t.carry_forward_max)}`}
                  {t.counts_weekends && " · counts weekends and holidays"}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="h-10" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil /> Edit</Button>
                <Button variant="outline" className="h-10" onClick={() => setActive(t, !t.active)} aria-label={`${t.active ? "Retire" : "Restore"} ${t.name}`}>
                  {t.active ? "Retire" : <><Undo2 /> Restore</>}
                </Button>
              </div>
            </li>
          ))}
          {types.length === 0 && <li className="p-4 text-sm text-muted-foreground">No leave types yet. Add one to start recording leave.</li>}
        </ul>
      )}
      {editing && <LeaveTypeDialog type={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

const EMPTY_TYPE: LeaveTypeFormValues = { code: "", name: "", days_per_year: "", carry_forward_max: "0", paid: true, counts_weekends: false };

function LeaveTypeDialog({ type, onClose }: { type: LeaveTypeOut | null; onClose: () => void }) {
  const create = useCreateLeaveType();
  const update = useUpdateLeaveType();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: type
      ? { code: type.code, name: type.name, days_per_year: type.days_per_year === null ? "" : String(type.days_per_year), carry_forward_max: String(type.carry_forward_max), paid: type.paid, counts_weekends: type.counts_weekends }
      : EMPTY_TYPE,
    validators: { onChange: leaveTypeFormSchema, onSubmit: leaveTypeFormSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      const v = leaveTypeFormSchema.parse(value);
      const body = { name: v.name, days_per_year: v.days_per_year === "" ? null : Number(v.days_per_year), carry_forward_max: Number(v.carry_forward_max), paid: v.paid, counts_weekends: v.counts_weekends };
      try {
        if (type) await update.mutateAsync({ id: type.id, body });
        else await create.mutateAsync({ code: v.code, ...body });
        toast.success(type ? "Leave type saved" : "Leave type added");
        onClose();
      } catch (e) {
        setServerError((e as Error).message);
      }
    },
  });
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{type ? `Edit ${type.name}` : "Add leave type"}</DialogTitle>
          <DialogDescription>Leave days are counted for each person, each leave year.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="flex flex-col gap-4">
          <ServerError message={serverError} />
          <div className="grid grid-cols-3 gap-3">
            <form.Field name="name">
              {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
                <Field id="lt-name" label="Name" error={error} className="col-span-2 flex flex-col gap-1.5">
                  <Input id="lt-name" className="h-10" maxLength={60} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>); }}
            </form.Field>
            <form.Field name="code">
              {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
                <Field id="lt-code" label="Code" error={error}>
                  <Input id="lt-code" className="h-10 uppercase" maxLength={8} disabled={Boolean(type)} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>); }}
            </form.Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <form.Field name="days_per_year">
              {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
                <Field id="lt-days" label="Days per year" error={error} hint="Empty means no limit.">
                  <Input id="lt-days" inputMode="decimal" className="h-10" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>); }}
            </form.Field>
            <form.Field name="carry_forward_max">
              {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
                <Field id="lt-carry" label="Carry forward up to" error={error} hint="Days kept into next year.">
                  <Input id="lt-carry" inputMode="decimal" className="h-10" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>); }}
            </form.Field>
          </div>
          <form.Field name="paid">
            {(field) => (
              <label className="flex min-h-10 items-center gap-3 text-sm"><Checkbox checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Paid leave" /> Paid leave</label>
            )}
          </form.Field>
          <form.Field name="counts_weekends">
            {(field) => (
              <label className="flex min-h-10 items-start gap-3 text-sm">
                <Checkbox checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Counts weekends and holidays" className="mt-0.5" />
                <span>Counts weekends and holidays<span className="block text-xs text-muted-foreground">For leave that runs through every calendar day, such as maternity leave.</span></span>
              </label>
            )}
          </form.Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={busy}>{busy ? "Saving…" : type ? "Save" : "Add leave type"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
