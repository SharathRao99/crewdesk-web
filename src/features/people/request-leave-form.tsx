"use client";

import { useForm, useStore } from "@tanstack/react-form";
import { ArrowLeft, CircleAlert, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isoDate } from "@/lib/schemas";
import { cn } from "@/lib/utils";

import { Field, ServerError, firstError } from "./fields";
import { DAY_PARTS, dayNum, daysText, requestFormSchema, type RequestFormValues } from "./leave-schema";
import { RoutingNote } from "./my-requests-page";
import { usePreviewMyRequest, useRequestLeave } from "./request-queries";
import { useMyBalances } from "./self-queries";

const EMPTY: RequestFormValues = { type_id: "", start_date: "", end_date: "", day_part: "full", reason: "" };

function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => { const t = setTimeout(() => setDebounced(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return debounced;
}

/** An employee asks for leave. The days are worked out as they type, the same way HR sees them. */
export function RequestLeaveForm() {
  const router = useRouter();
  const send = useRequestLeave();
  const balances = useMyBalances(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm({
    defaultValues: EMPTY,
    validators: { onChange: requestFormSchema, onSubmit: requestFormSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      const v = requestFormSchema.parse(value);
      try {
        await send.mutateAsync({ type_id: v.type_id, start_date: v.start_date, end_date: v.end_date || null, day_part: v.day_part, reason: v.reason || null });
        toast.success("Request sent");
        router.push("/people/me/requests");
      } catch (e) {
        setServerError((e as Error).message);
      }
    },
  });

  const values = useStore(form.store, (s) => s.values);
  const single = values.end_date === "" || values.end_date === values.start_date;
  const ready = isoDate.safeParse(values.start_date).success && (values.end_date === "" || (isoDate.safeParse(values.end_date).success && values.end_date >= values.start_date))
    && values.type_id !== "" && (values.day_part === "full" || single);
  const asked = useDebounced(ready ? { type_id: values.type_id, start_date: values.start_date, end_date: values.end_date || undefined, day_part: values.day_part } : null);
  const preview = usePreviewMyRequest(ready ? asked : null);
  const p = ready ? preview.data : undefined;
  const typeItems = (balances.data?.types ?? []).filter((t) => t.active).map((t) => ({
    value: t.type_id, label: t.remaining == null ? t.name : `${t.name} (${dayNum(t.remaining)} left now)`,
  }));
  const blocked = Boolean(p?.conflict) || (ready && preview.isError);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/people/me/requests" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> My requests</Link>
      <h1 className="text-xl font-semibold">Request leave</h1>
      <RoutingNote />

      <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="mt-4 flex flex-col gap-4">
        <ServerError message={serverError} />
        <form.Field name="type_id">
          {(field) => {
            const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined;
            return (
              <Field id="type" label="Leave type" error={error}>
                <Select value={field.state.value || null} items={typeItems} onValueChange={(v) => { field.handleChange(v ?? ""); field.handleBlur(); }}>
                  <SelectTrigger id="type" aria-label="Leave type" aria-invalid={Boolean(error)} className="h-10 w-full"><SelectValue placeholder="Choose a leave type" /></SelectTrigger>
                  <SelectContent>{typeItems.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            );
          }}
        </form.Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <form.Field name="start_date">
            {(field) => {
              const error = field.state.meta.isTouched ? firstError(field.state.meta.errors) : undefined;
              return (
                <Field id="start_date" label="First day" error={error}>
                  <Input id="start_date" type="date" className="h-10" value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>
              );
            }}
          </form.Field>
          <form.Field name="end_date">
            {(field) => {
              const error = firstError(field.state.meta.errors);
              return (
                <Field id="end_date" label="Last day (leave empty for one day)" error={error}>
                  <Input id="end_date" type="date" className="h-10" min={values.start_date || undefined} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
                </Field>
              );
            }}
          </form.Field>
        </div>
        <form.Field name="day_part">
          {(field) => (
            <fieldset disabled={!single} className="disabled:opacity-60">
              <legend className="mb-1.5 text-sm font-medium">Part of the day</legend>
              <div role="radiogroup" aria-label="Part of the day" className="flex flex-wrap gap-2">
                {DAY_PARTS.map((d) => (
                  <button key={d.value} type="button" role="radio" aria-checked={field.state.value === d.value} disabled={!single} onClick={() => field.handleChange(d.value)}
                    className={cn("min-h-10 rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", field.state.value === d.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>{d.label}</button>
                ))}
              </div>
            </fieldset>
          )}
        </form.Field>

        <section aria-live="polite" aria-label="What this leave counts as" className="rounded-xl border bg-muted/30 p-4">
          {!ready ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Info className="size-4 shrink-0" aria-hidden /> Choose the leave type and dates to see how many days this counts as.</p>
          ) : preview.isError && !p ? (
            <p role="alert" className="flex items-start gap-2 text-sm text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {preview.error.message}</p>
          ) : !p ? (
            <p className="text-sm text-muted-foreground">Counting days…</p>
          ) : (
            <div className="space-y-1.5 text-sm">
              <p className="text-lg font-semibold tabular-nums">{daysText(p.days)}</p>
              {(p.skipped_weekend > 0 || p.skipped_holidays.length > 0) && (
                <p className="text-muted-foreground">Not counted: {[p.skipped_weekend > 0 && `${p.skipped_weekend} weekly off ${p.skipped_weekend === 1 ? "day" : "days"}`, ...p.skipped_holidays.map((h) => `${h.name} (${h.date})`)].filter(Boolean).join(", ")}</p>
              )}
              {p.unlimited ? <p className="text-muted-foreground">This leave type has no limit.</p> : p.years.map((y) => (
                <p key={y.label} className={cn((y.remaining_after ?? 0) < 0 ? "text-destructive" : "text-muted-foreground")}>Balance {y.label}: {dayNum(y.remaining_before)} left, {dayNum(y.remaining_after)} after this leave</p>
              ))}
              {p.over_balance && <p className="text-destructive">This is more than your balance. Only HR can approve it.</p>}
              {p.conflict && <p role="alert" className="flex items-start gap-2 text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {p.conflict}</p>}
            </div>
          )}
        </section>

        <form.Field name="reason">
          {(field) => {
            const error = firstError(field.state.meta.errors);
            return (
              <Field id="reason" label="Reason (optional)" error={error}>
                <Input id="reason" className="h-10" maxLength={300} value={field.state.value} aria-invalid={Boolean(error)} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} />
              </Field>
            );
          }}
        </form.Field>

        <div className="flex gap-2 pt-2">
          <Button type="submit" className="h-11 flex-1 sm:flex-none sm:px-8" disabled={send.isPending || blocked}>{send.isPending ? "Sending…" : "Send request"}</Button>
          <Link href="/people/me/requests" className={buttonVariants({ variant: "ghost", className: "h-11" })}>Cancel</Link>
        </div>
      </form>
    </div>
  );
}
