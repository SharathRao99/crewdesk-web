"use client";

import { format, parseISO } from "date-fns";
import { CalendarOff, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { parseAsInteger, useQueryState } from "nuqs";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { HolidayOut } from "@/lib/api/types";
import { REVEAL, stagger } from "@/lib/reveal";
import { cn } from "@/lib/utils";

import { Field, ServerError } from "./fields";
import { holidayFormSchema } from "./leave-schema";
import { currentYear } from "./years";
import { useCreateHoliday, useDeleteHoliday, useHolidays, useUpdateHoliday } from "./leave-queries";

/** The company's holidays, by year. Leave is not counted on these days. */
export function HolidaysPage() {
  const [yearParam, setYearParam] = useQueryState("year", parseAsInteger.withOptions({ history: "replace", clearOnDefault: true }));
  const year = yearParam ?? currentYear();
  const list = useHolidays(year);
  const [editing, setEditing] = useState<HolidayOut | null>(null);
  const [deleting, setDeleting] = useState<HolidayOut | null>(null);
  const go = (y: number) => setYearParam(y === currentYear() ? null : y);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="text-xl font-semibold">Holidays</h1>
      <p className="text-sm text-muted-foreground">Leave is not counted on these days. Weekly off days are set under Company rules.</p>

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="outline" className="h-10 px-3" aria-label="Previous year" onClick={() => go(year - 1)} disabled={year <= 1971}><ChevronLeft /></Button>
        <h2 className="text-lg font-semibold tabular-nums" aria-live="polite">{year}</h2>
        <Button variant="outline" className="h-10 px-3" aria-label="Next year" onClick={() => go(year + 1)} disabled={year >= 2199}><ChevronRight /></Button>
      </div>

      <AddHoliday year={year} />

      <div className="mt-4">
        {list.isError && !list.data ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            {list.error.message} <Button variant="outline" className="ml-2 h-10" onClick={() => list.refetch()}>Try again</Button>
          </div>
        ) : !list.data ? (
          <div className="space-y-2" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
        ) : list.data.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <CalendarOff className="mx-auto size-6 text-muted-foreground" aria-hidden />
            <p className="mt-2 font-medium">No holidays for {year} yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Add the days your company is closed so they are not counted as leave.</p>
          </div>
        ) : (
          <ul className="divide-y rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)]">
            {list.data.map((h, i) => (
              <li key={h.id} style={stagger(i)} className={cn(REVEAL, "flex items-center justify-between gap-3 p-3 sm:p-4")}>
                <div className="min-w-0">
                  <div className="truncate font-medium">{h.name}</div>
                  <div className="text-sm text-muted-foreground">{format(parseISO(h.date), "EEEE, d MMMM")}</div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" className="h-10 px-3" aria-label={`Edit ${h.name}`} onClick={() => setEditing(h)}><Pencil /></Button>
                  <Button variant="outline" className="h-10 px-3" aria-label={`Delete ${h.name}`} onClick={() => setDeleting(h)}><Trash2 /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && <EditHoliday holiday={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteHoliday holiday={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}

function AddHoliday({ year }: { year: number }) {
  const create = useCreateHoliday();
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<{ date?: string; name?: string; server?: string }>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = holidayFormSchema.safeParse({ date, name });
    if (!parsed.success) {
      const by = Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]));
      return setErrors({ date: by.date, name: by.name });
    }
    setErrors({});
    try {
      await create.mutateAsync(parsed.data);
      toast.success("Holiday added");
      setDate(""); setName("");
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  return (
    <form onSubmit={submit} noValidate className="mt-4 rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-3 sm:p-4" aria-label="Add a holiday">
      <ServerError message={errors.server ?? null} />
      <div className="mt-0 grid gap-3 sm:grid-cols-[11rem_1fr_auto] sm:items-start">
        <Field id="h-date" label="Date" error={errors.date}>
          <Input id="h-date" type="date" className="h-10" min={`${year}-01-01`} max={`${year}-12-31`} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
        </Field>
        <Field id="h-name" label="Name" error={errors.name}>
          <Input id="h-name" className="h-10" maxLength={80} placeholder="e.g. Republic Day" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
        </Field>
        <Button type="submit" className="h-10 sm:mt-[1.625rem]" disabled={create.isPending}><Plus /> Add holiday</Button>
      </div>
    </form>
  );
}

function EditHoliday({ holiday, onClose }: { holiday: HolidayOut; onClose: () => void }) {
  const update = useUpdateHoliday();
  const [date, setDate] = useState(holiday.date);
  const [name, setName] = useState(holiday.name);
  const [errors, setErrors] = useState<{ date?: string; name?: string; server?: string }>({});
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = holidayFormSchema.safeParse({ date, name });
    if (!parsed.success) {
      const by = Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]));
      return setErrors({ date: by.date, name: by.name });
    }
    try {
      await update.mutateAsync({ id: holiday.id, body: parsed.data });
      toast.success("Holiday saved");
      onClose();
    } catch (err) {
      setErrors({ server: (err as Error).message });
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Edit holiday</DialogTitle><DialogDescription>Changing the date changes which days are not counted as leave.</DialogDescription></DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <ServerError message={errors.server ?? null} />
          <Field id="eh-date" label="Date" error={errors.date}><Input id="eh-date" type="date" className="h-10" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field id="eh-name" label="Name" error={errors.name}><Input id="eh-name" className="h-10" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={update.isPending}>{update.isPending ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteHoliday({ holiday, onClose }: { holiday: HolidayOut; onClose: () => void }) {
  const del = useDeleteHoliday();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete {holiday.name}?</DialogTitle>
          <DialogDescription>Leave already recorded keeps its day count. New leave on {format(parseISO(holiday.date), "d MMMM")} will count as a working day.</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="h-10" onClick={onClose}>Keep it</Button>
          <Button variant="destructive" className="h-10" disabled={del.isPending}
            onClick={async () => { try { await del.mutateAsync(holiday.id); toast.success("Holiday deleted"); onClose(); } catch (e) { toast.error((e as Error).message); } }}>
            Delete holiday
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
