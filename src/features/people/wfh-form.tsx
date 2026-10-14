"use client";

import { useForm, useStore } from "@tanstack/react-form";
import { ArrowLeft, CircleAlert, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WfhPreviewOut } from "@/lib/api/types";
import { isoDate } from "@/lib/schemas";
import { cn } from "@/lib/utils";

import { EmployeePicker } from "./employee-picker";
import { Field, ServerError, firstError } from "./fields";
import { DAY_PARTS, daysText, wfhRecordSchema, wfhRequestSchema } from "./leave-schema";
import { RoutingNote } from "./my-requests-page";
import { useRequestWfh, usePreviewMyWfh, usePreviewWfhRecord, useRecordWfh } from "./wfh-queries";

type DayPart = "full" | "first_half" | "second_half";

function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => { const t = setTimeout(() => setDebounced(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return debounced;
}

/** What these days would be, month by month against the company's limit. Shared by the request form and HR's. */
function PreviewPanel({ ready, p, error, loading, who }: { ready: boolean; p?: WfhPreviewOut; error?: string; loading: boolean; who: "employee" | "hr" }) {
  return (
    <section aria-live="polite" aria-label="What this counts as" className="rounded-xl border bg-muted/30 p-4">
      {!ready ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Info className="size-4 shrink-0" aria-hidden /> Choose the dates to see how many working days this counts as.</p>
      ) : error && !p ? (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}</p>
      ) : loading || !p ? (
        <p className="text-sm text-muted-foreground">Counting days…</p>
      ) : (
        <div className="space-y-1.5 text-sm">
          <p className="text-lg font-semibold tabular-nums">{daysText(p.days)}</p>
          {(p.skipped_weekend > 0 || p.skipped_holidays.length > 0) && (
            <p className="text-muted-foreground">Not counted: {[p.skipped_weekend > 0 && `${p.skipped_weekend} weekly off ${p.skipped_weekend === 1 ? "day" : "days"}`, ...p.skipped_holidays.map((h) => `${h.name} (${h.date})`)].filter(Boolean).join(", ")}</p>
          )}
          {p.months.map((m) => (
            <p key={m.month} className={cn(m.over ? "text-destructive" : "text-muted-foreground")}>
              {m.label}: {m.used_before + m.days} {m.limit ? `of ${m.limit} allowed` : "(no limit)"} ({m.used_before} already{m.limit ? "" : " recorded"})
            </p>
          ))}
          {p.over_limit && <p className="text-destructive">{who === "employee" ? "This is over the monthly limit. Only HR can approve it." : "This is over the monthly limit."}</p>}
          {p.conflict && <p role="alert" className="flex items-start gap-2 text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {p.conflict}</p>}
        </div>
      )}
    </section>
  );
}

function PartOfDay({ value, onChange, single }: { value: string; onChange: (v: "full" | "first_half" | "second_half") => void; single: boolean }) {
  return (
    <fieldset disabled={!single} className="disabled:opacity-60">
      <legend className="mb-1.5 text-sm font-medium">Part of the day</legend>
      <div role="radiogroup" aria-label="Part of the day" className="flex flex-wrap gap-2">
        {DAY_PARTS.map((d) => (
          <button key={d.value} type="button" role="radio" aria-checked={value === d.value} disabled={!single} onClick={() => onChange(d.value)}
            className={cn("min-h-10 rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", value === d.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>{d.label}</button>
        ))}
      </div>
      {!single && <p className="mt-1 text-xs text-muted-foreground">Half days are for a single date.</p>}
    </fieldset>
  );
}

/** An employee asks to work from home. */
export function RequestWfhForm() {
  const router = useRouter();
  const send = useRequestWfh();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { start_date: "", end_date: "", day_part: "full" as DayPart, reason: "" },
    validators: { onChange: wfhRequestSchema, onSubmit: wfhRequestSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      const v = wfhRequestSchema.parse(value);
      try {
        await send.mutateAsync({ start_date: v.start_date, end_date: v.end_date || null, day_part: v.day_part, reason: v.reason || null });
        toast.success("Request sent");
        router.push("/people/me/requests");
      } catch (e) {
        setServerError((e as Error).message);
      }
    },
  });
  const values = useStore(form.store, (s) => s.values);
  const single = values.end_date === "" || values.end_date === values.start_date;
  const ready = isoDate.safeParse(values.start_date).success && (values.end_date === "" || (isoDate.safeParse(values.end_date).success && values.end_date >= values.start_date)) && (values.day_part === "full" || single);
  const asked = useDebounced(ready ? { start_date: values.start_date, end_date: values.end_date || undefined, day_part: values.day_part } : null);
  const preview = usePreviewMyWfh(ready ? asked : null);
  const p = ready ? preview.data : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/people/me/wfh" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Work from home</Link>
      <h1 className="text-xl font-semibold">Request work from home</h1>
      <RoutingNote />
      <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="mt-4 flex flex-col gap-4">
        <ServerError message={serverError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <form.Field name="start_date">
            {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
              <Field id="start_date" label="First day" error={error}><Input id="start_date" type="date" className="h-10" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
          </form.Field>
          <form.Field name="end_date">
            {(field) => { const error = firstError(field.state.meta.errors); return (
              <Field id="end_date" label="Last day (leave empty for one day)" error={error}><Input id="end_date" type="date" className="h-10" min={values.start_date || undefined} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
          </form.Field>
        </div>
        <form.Field name="day_part">{(field) => <PartOfDay value={field.state.value} onChange={field.handleChange} single={single} />}</form.Field>
        <PreviewPanel ready={ready} p={p} loading={preview.isFetching} error={preview.isError ? preview.error.message : undefined} who="employee" />
        <form.Field name="reason">
          {(field) => { const error = firstError(field.state.meta.errors); return (
            <Field id="reason" label="Reason (optional)" error={error}><Input id="reason" className="h-10" maxLength={300} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
        </form.Field>
        <div className="flex gap-2 pt-2">
          <Button type="submit" className="h-11 flex-1 sm:flex-none sm:px-8" disabled={send.isPending || Boolean(p?.conflict) || (ready && preview.isError)}>{send.isPending ? "Sending…" : "Send request"}</Button>
          <Link href="/people/me/wfh" className={buttonVariants({ variant: "ghost", className: "h-11" })}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}

/** HR records work from home for someone, without a request. */
export function RecordWfhForm() {
  const router = useRouter();
  const record = useRecordWfh();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { employee_id: "", start_date: "", end_date: "", day_part: "full" as DayPart, reason: "", note: "", approved_by_id: "", allow_over_limit: false },
    validators: { onChange: wfhRecordSchema, onSubmit: wfhRecordSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      const v = wfhRecordSchema.parse(value);
      try {
        const rec = await record.mutateAsync({ employee_id: v.employee_id, start_date: v.start_date, end_date: v.end_date || null, day_part: v.day_part, reason: v.reason || null, note: v.note || null, approved_by_id: v.approved_by_id || null, allow_over_limit: v.allow_over_limit });
        toast.success(`Work from home recorded: ${daysText(rec.days)}`);
        router.push("/people/wfh?view=records");
      } catch (e) {
        setServerError((e as Error).message);
      }
    },
  });
  const values = useStore(form.store, (s) => s.values);
  const single = values.end_date === "" || values.end_date === values.start_date;
  const ready = values.employee_id !== "" && isoDate.safeParse(values.start_date).success && (values.end_date === "" || (isoDate.safeParse(values.end_date).success && values.end_date >= values.start_date)) && (values.day_part === "full" || single);
  const asked = useDebounced(ready ? { employee_id: values.employee_id, start_date: values.start_date, end_date: values.end_date || undefined, day_part: values.day_part } : null);
  const preview = usePreviewWfhRecord(ready ? asked : null);
  const p = ready ? preview.data : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/people/wfh?view=records" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Work from home</Link>
      <h1 className="text-xl font-semibold">Record work from home</h1>
      <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="mt-4 flex flex-col gap-4">
        <ServerError message={serverError} />
        <form.Field name="employee_id">
          {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
            <Field id="employee" label="Employee" error={error}><EmployeePicker id="employee" value={field.state.value} onChange={(id) => { field.handleChange(id); field.handleBlur(); }} invalid={Boolean(error)} describedBy={error ? "employee-error" : undefined} /></Field>); }}
        </form.Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <form.Field name="start_date">
            {(field) => { const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined; return (
              <Field id="start_date" label="First day" error={error}><Input id="start_date" type="date" className="h-10" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
          </form.Field>
          <form.Field name="end_date">
            {(field) => { const error = firstError(field.state.meta.errors); return (
              <Field id="end_date" label="Last day (leave empty for one day)" error={error}><Input id="end_date" type="date" className="h-10" min={values.start_date || undefined} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
          </form.Field>
        </div>
        <form.Field name="day_part">{(field) => <PartOfDay value={field.state.value} onChange={field.handleChange} single={single} />}</form.Field>
        <PreviewPanel ready={ready} p={p} loading={preview.isFetching} error={preview.isError ? preview.error.message : undefined} who="hr" />
        {p?.over_limit && !p.conflict && (
          <form.Field name="allow_over_limit">
            {(field) => (
              <label className="flex min-h-10 items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
                <Checkbox checked={field.state.value} onCheckedChange={(v) => field.handleChange(Boolean(v))} aria-label="Record anyway" className="mt-0.5" />
                <span><b>Record anyway</b><span className="block text-muted-foreground">This goes over the monthly limit. It will be marked as over the limit.</span></span>
              </label>
            )}
          </form.Field>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <form.Field name="approved_by_id">
            {(field) => (
              <Field id="approved" label="Approved by (optional)"><EmployeePicker id="approved" value={field.state.value} onChange={field.handleChange} optional exclude={values.employee_id} placeholder="Recorded by HR" /></Field>)}
          </form.Field>
          <form.Field name="reason">
            {(field) => { const error = firstError(field.state.meta.errors); return (
              <Field id="reason" label="Reason (optional)" error={error}><Input id="reason" className="h-10" maxLength={300} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
          </form.Field>
        </div>
        <form.Field name="note">
          {(field) => { const error = firstError(field.state.meta.errors); return (
            <Field id="note" label="Note (optional)" error={error}><Textarea id="note" rows={2} maxLength={500} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} /></Field>); }}
        </form.Field>
        <div className="flex gap-2 pt-2">
          <Button type="submit" className="h-11 flex-1 sm:flex-none sm:px-8" disabled={record.isPending || Boolean(p?.conflict) || (ready && preview.isError) || Boolean(p?.over_limit && !values.allow_over_limit)}>{record.isPending ? "Saving…" : "Record work from home"}</Button>
          <Link href="/people/wfh?view=records" className={buttonVariants({ variant: "ghost", className: "h-11" })}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
