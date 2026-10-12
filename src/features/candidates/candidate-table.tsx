"use client";

import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { useMemo } from "react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CandidateListItem } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import type { SORTS } from "./constants";
import { ContactLines, Expectation, LinkChips, PreferredBadge, ScoreBadge, StatusSelect } from "./ui-bits";

// Sorting and paging happen on the server (they are in the URL), so the table only builds the
// rows and cells. Features and the empty fallback live at module scope so they stay stable.
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, CandidateListItem>();
const EMPTY: CandidateListItem[] = [];

type Sort = (typeof SORTS)[number];
const SORT_BY_COLUMN: Record<string, Sort> = { score: "score", candidate: "name", years: "est_years", active: "last_active", status: "status", expectation: "expected_ctc" };

type Props = {
  rows: CandidateListItem[] | undefined;
  sort: Sort;
  order: "asc" | "desc";
  onSort: (sort: Sort) => void;
  onOpen: (c: CandidateListItem) => void;
  onStatus: (c: CandidateListItem, status: string) => void;
};

export function CandidateTable({ rows, sort, order, onSort, onOpen, onStatus }: Props) {
  const columns = useMemo(
    () =>
      helper.columns([
        helper.display({ id: "score", header: "Score", cell: ({ row }) => <ScoreBadge score={row.original.score} /> }),
        helper.display({
          id: "candidate",
          header: "Candidate",
          cell: ({ row }) => {
            const c = row.original;
            return (
              <div className="min-w-0 max-w-64">
                <button type="button" onClick={() => onOpen(c)} className="text-left font-medium text-primary hover:underline focus-visible:underline">
                  {c.name || c.login}
                </button>
                <div className="truncate text-xs text-muted-foreground">@{c.login}{c.company ? ` · ${c.company}` : ""}</div>
                {c.repos.length > 0 && <div className="truncate text-xs text-muted-foreground">{c.repos.slice(0, 3).join(", ")}</div>}
              </div>
            );
          },
        }),
        helper.display({ id: "location", header: "Location", cell: ({ row }) => (
          <div className="flex flex-col items-start gap-1">
            <span className="text-sm">{row.original.location ?? "-"}</span>
            {row.original.preferred && <PreferredBadge />}
          </div>
        ) }),
        helper.display({ id: "years", header: "~Years", cell: ({ row }) => <span className="tabular-nums">{row.original.est_years ?? "-"}</span> }),
        helper.display({ id: "links", header: "Links", cell: ({ row }) => <LinkChips c={row.original} className="max-w-52" /> }),
        helper.display({ id: "contact", header: "Contact", cell: ({ row }) => <ContactLines email={row.original.email} phone={row.original.phone} /> }),
        helper.display({ id: "expectation", header: "Expects", cell: ({ row }) => <Expectation item={row.original} /> }),
        helper.display({
          id: "status",
          header: "Status",
          cell: ({ row }) => (
            <div onClick={(e) => e.stopPropagation()} className="w-36">
              <StatusSelect value={row.original.status} label={`Status for ${row.original.name || row.original.login}`} onChange={(s) => onStatus(row.original, s)} />
            </div>
          ),
        }),
      ]),
    [onOpen, onStatus],
  );

  const table = useTable({ features, columns, data: rows ?? EMPTY });

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const key = SORT_BY_COLUMN[header.column.id];
                const active = key === sort;
                return (
                  <TableHead key={header.id} aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}>
                    {key ? (
                      <button type="button" onClick={() => onSort(key)} className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}>
                        <table.FlexRender header={header} />
                        {active ? order === "asc" ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" /> : <ChevronsUpDown className="size-3.5 opacity-50" />}
                      </button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} onClick={() => onOpen(row.original)} className="cursor-pointer align-top">
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id} className="align-top">
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
