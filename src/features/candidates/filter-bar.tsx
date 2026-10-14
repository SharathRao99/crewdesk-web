"use client";

import { Download, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Facets, RoleOut } from "@/lib/api/types";

import { SORTS, SORT_LABELS, STATUS_OPTIONS } from "./constants";
import { useCandidateFilters } from "./filters";

const ANSWER_ITEMS = [{ value: "any", label: "Any answers" }, { value: "yes", label: "Answered the form" }, { value: "no", label: "Not answered yet" }];
const BUDGET_ITEMS = [{ value: "any", label: "Any budget" }, { value: "within", label: "Within budget" }, { value: "stretch", label: "Stretch" }, { value: "over", label: "Over budget" }];
const MIN_SCORES = [0, 50, 60, 70, 80, 90].map((n) => ({ value: String(n), label: n === 0 ? "Any score" : `Score ${n}+` }));

type Props = { roles: RoleOut[]; role: string; facets: Facets | undefined; onExport: (format: "xlsx" | "csv") => void; exportable: boolean };

export function FilterBar({ roles, role, facets, onExport, exportable }: Props) {
  const [f, setF] = useCandidateFilters();
  const [text, setText] = useState(f.q);
  const [open, setOpen] = useState(false);

  // Search as you type, but only touch the URL (and the server) once typing pauses.
  useEffect(() => {
    if (text === f.q) return;
    const t = setTimeout(() => setF({ q: text || null, page: 1 }), 300);
    return () => clearTimeout(t);
  }, [text, f.q, setF]);

  const counts = Object.fromEntries((facets?.by_status ?? []).map((s) => [s.status, s.count]));
  const statusItems = [{ value: "all", label: `All statuses${facets ? ` (${facets.total})` : ""}` }, ...STATUS_OPTIONS.map((o) => ({ ...o, label: `${o.label}${facets ? ` (${counts[o.value] ?? 0})` : ""}` }))];
  const active = [f.status, f.min, f.email, f.phone, f.linkedin, f.portfolio, f.loc, f.answered, f.budget].filter(Boolean).length;
  const hasBudget = Boolean(roles.find((r) => r.name === role)?.budget);

  const toggles: [keyof typeof f, string][] = [["email", "Has email"], ["phone", "Has phone"], ["linkedin", "Has LinkedIn"], ["portfolio", "Has portfolio"]];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search candidates"
          placeholder="Search candidates" className="h-10 flex-1"
        />
        <Button variant="outline" className="h-10 md:hidden" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <SlidersHorizontal /> Filters{active ? ` (${active})` : ""}
        </Button>
      </div>

      <div className={`${open ? "flex" : "hidden"} flex-wrap items-end gap-3 md:flex`}>
        {roles.filter((r) => r.candidates > 0 || r.name === role).length > 1 && (
          <Select value={role} onValueChange={(v) => v && setF({ role: v, page: 1, c: null })} items={roles.map((r) => ({ value: r.name, label: r.name }))}>
            <SelectTrigger aria-label="Role" className="h-10 min-w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="w-max min-w-(--anchor-width) max-w-[90vw]">{roles.filter((r) => r.candidates > 0 || r.name === role).map((r) => <SelectItem key={r.name} value={r.name}>{r.name} ({r.candidates})</SelectItem>)}</SelectContent>
          </Select>
        )}
        <Select value={f.status ?? "all"} onValueChange={(v) => setF({ status: v && v !== "all" ? v : null, page: 1 })} items={statusItems}>
          <SelectTrigger aria-label="Status" className="h-10 min-w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{statusItems.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={String(f.min)} onValueChange={(v) => setF({ min: Number(v), page: 1 })} items={MIN_SCORES}>
          <SelectTrigger aria-label="Minimum score" className="h-10 min-w-32"><SelectValue /></SelectTrigger>
          <SelectContent>{MIN_SCORES.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={f.answered ?? "any"} items={ANSWER_ITEMS} onValueChange={(v) => setF({ answered: v === "yes" || v === "no" ? v : null, page: 1 })}>
          <SelectTrigger aria-label="Form answers" className="h-10 min-w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{ANSWER_ITEMS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={f.budget ?? "any"} items={BUDGET_ITEMS} disabled={!hasBudget} onValueChange={(v) => setF({ budget: v === "within" || v === "stretch" || v === "over" ? v : null, page: 1 })}>
          <SelectTrigger aria-label="Budget" title={hasBudget ? undefined : "Set a budget for this role on the Roles page first"} className="h-10 min-w-36"><SelectValue /></SelectTrigger>
          <SelectContent>{BUDGET_ITEMS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Input value={f.loc} onChange={(e) => setF({ loc: e.target.value || null, page: 1 })} aria-label="Location" placeholder="Location" className="h-10 w-36" />
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {toggles.map(([key, label]) => (
            <Label key={key} className="flex h-10 items-center gap-2 font-normal">
              <Checkbox checked={Boolean(f[key])} onCheckedChange={(v) => setF({ [key]: v ? true : null, page: 1 } as never)} />
              {label}
            </Label>
          ))}
        </div>
        <Select value={f.sort} onValueChange={(v) => v && setF({ sort: v as (typeof SORTS)[number], page: 1 })} items={SORTS.map((s) => ({ value: s, label: `Sort: ${SORT_LABELS[s]}` }))}>
          <SelectTrigger aria-label="Sort by" className="h-10 min-w-36 lg:hidden"><SelectValue /></SelectTrigger>
          <SelectContent>{SORTS.map((s) => <SelectItem key={s} value={s}>Sort: {SORT_LABELS[s]}</SelectItem>)}</SelectContent>
        </Select>
        <Button variant="ghost" className="h-10" onClick={() => { setText(""); setF({ q: null, status: null, min: null, email: null, phone: null, linkedin: null, portfolio: null, loc: null, answered: null, budget: null, sort: null, order: null, page: null }); }}>
          <RotateCcw /> Reset
        </Button>
        <div className="flex gap-2 md:ml-auto">
          <Button variant="outline" className="h-10" disabled={!exportable} onClick={() => onExport("xlsx")}><Download /> Excel</Button>
          <Button variant="outline" className="h-10" disabled={!exportable} onClick={() => onExport("csv")}><Download /> CSV</Button>
        </div>
      </div>
    </div>
  );
}
