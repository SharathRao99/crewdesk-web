"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ExportMenu } from "./export-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaginationBar } from "@/features/candidates/pagination-bar";
import type { LeaveOut } from "@/lib/api/types";
import { REVEAL, stagger } from "@/lib/reveal";

import { EmployeePicker } from "./employee-picker";
import { LEAVE_PAGE_SIZE, dayNum, type LeaveListParams } from "./leave-schema";
import { useLeaveList, useLeaveTypes } from "./leave-queries";
import { formatDate } from "./ui-bits";

const parsers = {
  employee_id: parseAsString.withDefault(""),
  type_id: parseAsString.withDefault(""),
  status: parseAsStringLiteral(["recorded", "cancelled"] as const),
  date_from: parseAsString.withDefault(""),
  date_to: parseAsString.withDefault(""),
  page: parseAsInteger.withDefault(1),
};
const STATUS_ITEMS = [{ value: "all", label: "All" }, { value: "recorded", label: "Recorded" }, { value: "cancelled", label: "Cancelled" }];

export const dateSpan = (r: Pick<LeaveOut, "start_date" | "end_date" | "day_part">) =>
  (r.start_date === r.end_date ? formatDate(r.start_date) : `${formatDate(r.start_date)} to ${formatDate(r.end_date)}`) +
  (r.day_part === "first_half" ? " (first half)" : r.day_part === "second_half" ? " (second half)" : "");

function StatusPill({ status, over }: { status: string; over?: boolean }) {
  if (status === "cancelled") return <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge>;
  return over ? <Badge variant="destructive">Over balance</Badge> : <Badge variant="success">Recorded</Badge>;
}

export function LeavePage() {
  const [f, setF] = useQueryStates(parsers, { history: "replace", clearOnDefault: true });
  const types = useLeaveTypes();
  const params: LeaveListParams = { employee_id: f.employee_id, type_id: f.type_id, status: f.status ?? "", date_from: f.date_from, date_to: f.date_to, page: f.page };
  const list = useLeaveList(params);
  const rows = list.data?.items;
  const total = list.data?.total ?? 0;
  const filtered = Boolean(f.employee_id || f.type_id || f.status || f.date_from || f.date_to);
  const typeItems = [{ value: "all", label: "All leave types" }, ...(types.data ?? []).map((t) => ({ value: t.id, label: t.name }))];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Leave</h1>
          <p className="text-sm text-muted-foreground">{list.data ? `${total} ${total === 1 ? "record" : "records"}${filtered ? " match" : ""}` : " "}</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <ExportMenu sets={[
            { label: filtered ? "Leave records (these filters)" : "Leave records", path: "/people/leave/export", params: { employee_id: f.employee_id, type_id: f.type_id, status: f.status, date_from: f.date_from, date_to: f.date_to } },
            { label: "Everyone's balances", path: "/people/leave/balances-export" },
          ]} />
          <Link href="/people/leave/new" className={buttonVariants({ className: "h-10 shrink-0" })}><Plus /> Record leave</Link>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="f-emp" className="mb-1.5 block text-sm font-medium">Employee</label>
          <EmployeePicker id="f-emp" value={f.employee_id} onChange={(id) => setF({ employee_id: id || null, page: 1 })} optional placeholder="Anyone" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium">Leave type</label>
          <Select value={f.type_id || "all"} items={typeItems} onValueChange={(v) => setF({ type_id: v && v !== "all" ? v : null, page: 1 })}>
            <SelectTrigger aria-label="Leave type" className="h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{typeItems.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium">Status</label>
          <Select value={f.status ?? "all"} items={STATUS_ITEMS} onValueChange={(v) => setF({ status: v === "recorded" || v === "cancelled" ? v : null, page: 1 })}>
            <SelectTrigger aria-label="Status" className="h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{STATUS_ITEMS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <label htmlFor="f-from" className="mb-1.5 block text-sm font-medium">From</label>
          <Input id="f-from" type="date" className="h-10" value={f.date_from} onChange={(e) => setF({ date_from: e.target.value || null, page: 1 })} />
        </div>
        <div>
          <label htmlFor="f-to" className="mb-1.5 block text-sm font-medium">To</label>
          <Input id="f-to" type="date" className="h-10" value={f.date_to} onChange={(e) => setF({ date_to: e.target.value || null, page: 1 })} />
        </div>
      </div>

      <div className="mt-4">
        {list.isError && !rows ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <p>{list.error.message}</p>
            <Button variant="outline" className="mt-3 h-10" onClick={() => list.refetch()}>Try again</Button>
          </div>
        ) : !rows ? (
          <div className="space-y-2" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center">
            <p className="font-medium">{filtered ? "No leave matches these filters" : "No leave recorded yet"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{filtered ? "Try different filters." : "Record the first leave to see it here."}</p>
            {filtered
              ? <Button variant="outline" className="mt-4 h-10" onClick={() => setF({ employee_id: null, type_id: null, status: null, date_from: null, date_to: null, page: 1 })}>Clear filters</Button>
              : <Link href="/people/leave/new" className={buttonVariants({ className: "mt-4 h-10" })}><Plus /> Record leave</Link>}
          </div>
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-lg border md:block">
              <Table>
                <TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Leave</TableHead><TableHead>Dates</TableHead><TableHead className="text-right">Days</TableHead><TableHead>Approved by</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id} className={r.status === "cancelled" ? "opacity-60" : undefined}>
                      <TableCell><Link href={`/people/leave/${r.id}`} className="font-medium text-primary hover:underline">{r.employee_name ?? "Former employee"}</Link></TableCell>
                      <TableCell>{r.type_name}</TableCell>
                      <TableCell className="whitespace-nowrap">{dateSpan(r)}</TableCell>
                      <TableCell className="text-right tabular-nums">{dayNum(r.days)}</TableCell>
                      <TableCell>{r.approved_by_name ?? <span className="text-muted-foreground">-</span>}</TableCell>
                      <TableCell><StatusPill status={r.status} over={r.over_balance} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col gap-3 md:hidden">
              {rows.map((r, i) => (
                <li key={r.id} style={stagger(i)} className={`${REVEAL} rounded-lg border bg-card p-3 ${r.status === "cancelled" ? "opacity-60" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/people/leave/${r.id}`} className="min-w-0 truncate font-medium text-primary">{r.employee_name ?? "Former employee"}</Link>
                    <StatusPill status={r.status} over={r.over_balance} />
                  </div>
                  <div className="mt-1 text-sm">{r.type_name} · {dayNum(r.days)} {r.days === 1 ? "day" : "days"}</div>
                  <div className="text-sm text-muted-foreground">{dateSpan(r)}</div>
                  {r.approved_by_name && <div className="mt-1 text-xs text-muted-foreground">Approved by {r.approved_by_name}</div>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {rows && total > 0 && <PaginationBar page={f.page} total={total} pageSize={LEAVE_PAGE_SIZE} busy={list.isFetching} onPage={(page) => setF({ page })} />}
    </div>
  );
}
