"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaginationBar } from "@/features/candidates/pagination-bar";
import type { EmployeeOut } from "@/lib/api/types";
import { REVEAL, stagger } from "@/lib/reveal";

import { EmployeeAvatar } from "./employee-avatar";
import { useEmployeeList } from "./queries";
import { PAGE_SIZE, SORT_KEYS, type ListParams } from "./schema";
import { StatusBadge, formatDate } from "./ui-bits";

// What the list shows lives in the URL, so a refresh, the back button and a shared link all show the same view.
// The server page reads the same names (parseListParams) to fetch the first page before the browser loads.
const parsers = {
  q: parseAsString.withDefault(""),
  status: parseAsStringLiteral(["active", "inactive"] as const),
  sort: parseAsStringLiteral(SORT_KEYS).withDefault("name"),
  order: parseAsStringLiteral(["asc", "desc"] as const).withDefault("asc"),
  page: parseAsInteger.withDefault(1),
};

const SORT_ITEMS = [
  { value: "name:asc", label: "Name A to Z" },
  { value: "name:desc", label: "Name Z to A" },
  { value: "joining_date:desc", label: "Newest joiners first" },
  { value: "joining_date:asc", label: "Longest serving first" },
  { value: "employee_no:asc", label: "Employee number" },
];
const STATUS_ITEMS = [{ value: "all", label: "All employees" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }];

export function EmployeesPage() {
  const [f, setF] = useQueryStates(parsers, { history: "replace", clearOnDefault: true });
  const [text, setText] = useState(f.q);

  // Search as you type, but only touch the URL (and the server) once typing pauses.
  useEffect(() => {
    if (text === f.q) return;
    const t = setTimeout(() => setF({ q: text || null, page: 1 }), 300);
    return () => clearTimeout(t);
  }, [text, f.q, setF]);

  const params: ListParams = { q: f.q.trim(), status: f.status ?? "", sort: f.sort, order: f.order, page: f.page };
  const list = useEmployeeList(params);
  const rows = list.data?.items;
  const total = list.data?.total ?? 0;
  const filtered = Boolean(f.q || f.status);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Employees</h1>
          <p className="text-sm text-muted-foreground">{list.data ? `${total} ${filtered ? "match" : total === 1 ? "person" : "people"}` : " "}</p>
        </div>
        <Link href="/people/employees/new" className={buttonVariants({ className: "h-10 shrink-0" })}><Plus /> Add employee</Link>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input aria-label="Search employees" placeholder="Search name, email, number, department" className="h-10 pl-9" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        </div>
        <Select value={f.status ?? "all"} items={STATUS_ITEMS} onValueChange={(v) => setF({ status: v === "active" || v === "inactive" ? v : null, page: 1 })}>
          <SelectTrigger aria-label="Show" className="h-10 w-full sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>{STATUS_ITEMS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select
          value={`${f.sort}:${f.order}`}
          items={SORT_ITEMS}
          onValueChange={(v) => { const [sort, order] = (v ?? "name:asc").split(":"); setF({ sort: sort as ListParams["sort"], order: order as ListParams["order"], page: 1 }); }}
        >
          <SelectTrigger aria-label="Sort by" className="h-10 w-full sm:w-52"><SelectValue /></SelectTrigger>
          <SelectContent>{SORT_ITEMS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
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
            <p className="font-medium">{filtered ? "No employees match these filters" : "No employees yet"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{filtered ? "Try a different search or show everyone." : "Add the first person to start recording leave."}</p>
            {filtered ? (
              <Button variant="outline" className="mt-4 h-10" onClick={() => { setText(""); setF({ q: null, status: null, page: 1 }); }}>Clear filters</Button>
            ) : (
              <Link href="/people/employees/new" className={buttonVariants({ className: "mt-4 h-10" })}><Plus /> Add employee</Link>
            )}
          </div>
        ) : (
          <>
            <EmployeeTable rows={rows} />
            <EmployeeCards rows={rows} />
          </>
        )}
      </div>

      {rows && total > 0 && <PaginationBar page={f.page} total={total} pageSize={PAGE_SIZE} busy={list.isFetching} onPage={(page) => setF({ page })} />}
    </div>
  );
}

function Person({ e }: { e: EmployeeOut }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <EmployeeAvatar id={e.id} name={e.name} className="size-10" />
      <div className="min-w-0">
        <Link href={`/people/employees/${e.id}`} className="block truncate font-medium text-primary hover:underline">{e.name}</Link>
        <div className="truncate text-xs text-muted-foreground">{e.work_email}</div>
      </div>
    </div>
  );
}

function EmployeeTable({ rows }: { rows: EmployeeOut[] }) {
  return (
    <div className="hidden overflow-hidden rounded-lg border md:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead><TableHead>No.</TableHead><TableHead>Role</TableHead><TableHead>Manager</TableHead><TableHead>Joined</TableHead><TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="max-w-72"><Person e={e} /></TableCell>
              <TableCell className="tabular-nums text-muted-foreground">{e.employee_no}</TableCell>
              <TableCell>
                <div>{e.designation ?? <span className="text-muted-foreground">-</span>}</div>
                {e.department && <div className="text-xs text-muted-foreground">{e.department}</div>}
              </TableCell>
              <TableCell>{e.manager_name ?? <span className="text-muted-foreground">-</span>}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(e.joining_date)}</TableCell>
              <TableCell><StatusBadge status={e.status} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function EmployeeCards({ rows }: { rows: EmployeeOut[] }) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {rows.map((e, i) => (
        <li key={e.id} style={stagger(i)} className={`${REVEAL} rounded-lg border bg-card p-3`}>
          <div className="flex items-start justify-between gap-3">
            <Person e={e} />
            <StatusBadge status={e.status} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Number</dt><dd className="truncate text-right tabular-nums">{e.employee_no}</dd>
            {(e.designation || e.department) && (<><dt className="text-muted-foreground">Role</dt><dd className="truncate text-right">{[e.designation, e.department].filter(Boolean).join(" · ")}</dd></>)}
            {e.manager_name && (<><dt className="text-muted-foreground">Manager</dt><dd className="truncate text-right">{e.manager_name}</dd></>)}
            <dt className="text-muted-foreground">Joined</dt><dd className="text-right">{formatDate(e.joining_date)}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}
