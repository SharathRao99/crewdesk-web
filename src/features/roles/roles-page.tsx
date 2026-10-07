"use client";

import { useForm } from "@tanstack/react-form";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoles } from "@/features/candidates/queries";
import type { RoleOut } from "@/lib/api/types";

import { useClearBudget, useSetBudget } from "./queries";

const amount = z.string().trim().refine((v) => v === "" || /^\d{1,3}(\.\d{1,2})?$/.test(v), "Use digits only, like 15 or 15.5");
const budgetSchema = z
  .object({ min: amount, max: amount.refine((v) => v !== "", "Enter the most you can pay"), stretch: amount })
  .superRefine((v, ctx) => {
    const n = (s: string) => (s === "" ? null : Number(s));
    const [lo, hi, st] = [n(v.min), n(v.max), n(v.stretch)];
    if (hi !== null && (hi <= 0 || hi > 500)) ctx.addIssue({ code: "custom", path: ["max"], message: "Enter an amount between 0 and 500 lakh" });
    if (lo !== null && hi !== null && lo > hi) ctx.addIssue({ code: "custom", path: ["min"], message: "The lowest amount cannot be above the most you can pay" });
    if (st !== null && hi !== null && st < hi) ctx.addIssue({ code: "custom", path: ["stretch"], message: "The stretch limit must be at or above the most you can pay" });
  });

export function RolesPage() {
  const { data: roles, isError, refetch } = useRoles();
  const [editing, setEditing] = useState<RoleOut | null>(null);
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Roles and budget</h1>
        <p className="text-sm text-muted-foreground">Say what you can pay for each role. When a candidate answers the salary form, we show whether their expectation is within budget, a stretch, or over.</p>
      </div>
      {isError ? (
        <div className="rounded-lg border py-10 text-center"><p className="font-medium">Could not load roles</p><Button className="mt-3 h-10" onClick={() => refetch()}>Try again</Button></div>
      ) : !roles ? (
        <Skeleton className="h-32 w-full" />
      ) : roles.length === 0 ? (
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">No roles yet. Ask an administrator to add one.</div>
      ) : (
        <ul className="flex flex-col gap-3">
          {roles.map((r) => (
            <li key={r.name} className="rounded-lg border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-medium">{r.name}</h2>
                  <p className="text-sm text-muted-foreground">{r.candidates} candidates · {r.min_years}-{r.max_years} years</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">{r.keywords.map((k) => <Badge key={k} variant="secondary">{k}</Badge>)}</div>
                </div>
                <Button variant="outline" className="h-10 shrink-0" onClick={() => setEditing(r)}><Pencil /> {r.budget ? "Edit budget" : "Set budget"}</Button>
              </div>
              <p className="mt-3 text-sm">
                {r.budget ? (
                  <>Budget: {r.budget.min != null ? `${r.budget.min} to ` : "up to "}<strong>{r.budget.max} lakh</strong> a year{r.budget.stretch_max ? `, stretch to ${r.budget.stretch_max}` : ""}.</>
                ) : (
                  <span className="text-muted-foreground">No budget set, so answers show no verdict.</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      {editing && <BudgetDialog key={editing.name} role={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function BudgetDialog({ role, onClose }: { role: RoleOut; onClose: () => void }) {
  const save = useSetBudget();
  const clear = useClearBudget();
  const [problem, setProblem] = useState<string | null>(null);
  const b = role.budget;
  const form = useForm({
    defaultValues: { min: b?.min != null ? String(b.min) : "", max: b ? String(b.max) : "", stretch: b?.stretch_max != null ? String(b.stretch_max) : "" },
    validators: { onChange: budgetSchema, onSubmit: budgetSchema },
    onSubmit: async ({ value }) => {
      setProblem(null);
      const n = (s: string) => (s.trim() === "" ? null : Number(s));
      try {
        await save.mutateAsync({ role: role.name, budget: { min: n(value.min), max: Number(value.max), stretch_max: n(value.stretch) } });
        onClose();
      } catch (e) {
        setProblem((e as Error).message);
      }
    },
  });
  const err = (errors: unknown[]) => errors.map((e) => (typeof e === "string" ? e : (e as { message?: string })?.message)).find(Boolean);

  const field = (name: "min" | "max" | "stretch", label: string, hint: string) => (
    <form.Field name={name}>
      {(f) => (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`budget-${name}`}>{label}</Label>
          <div className="flex items-center gap-2">
            <Input id={`budget-${name}`} inputMode="decimal" autoComplete="off" className="h-11" value={f.state.value} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} aria-describedby={`budget-${name}-hint`} aria-invalid={f.state.meta.isTouched && f.state.meta.errors.length > 0} />
            <span className="shrink-0 text-sm text-muted-foreground">lakh / year</span>
          </div>
          <p id={`budget-${name}-hint`} className="text-xs text-muted-foreground">{hint}</p>
          <p role={f.state.meta.isTouched && err(f.state.meta.errors) ? "alert" : undefined} className="min-h-5 text-sm text-destructive">{f.state.meta.isTouched ? err(f.state.meta.errors) : undefined}</p>
        </div>
      )}
    </form.Field>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="flex flex-col gap-3">
          <DialogHeader>
            <DialogTitle>Budget for {role.name}</DialogTitle>
            <DialogDescription>In lakh per year, judged against what candidates say they expect. Candidates never see this.</DialogDescription>
          </DialogHeader>
          {field("max", "The most you can pay", "A candidate expecting this or less is within budget.")}
          {field("stretch", "Stretch limit (optional)", "Slightly above your maximum that you would still consider.")}
          {field("min", "Lowest amount (optional)", "For your own reference.")}
          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          <DialogFooter>
            {b && <Button type="button" variant="ghost" className="h-10 sm:mr-auto" disabled={clear.isPending} onClick={() => clear.mutate(role.name, { onSuccess: onClose })}>Remove budget</Button>}
            <Button type="button" variant="outline" className="h-10" onClick={onClose}>Cancel</Button>
            <form.Subscribe selector={(s) => s.isSubmitting}>{(busy) => <Button type="submit" className="h-10" disabled={busy}>{busy ? "Saving…" : "Save budget"}</Button>}</form.Subscribe>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
