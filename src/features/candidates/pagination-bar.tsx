"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

import { PAGE_SIZE } from "./constants";

export function PaginationBar({ page, total, onPage, busy }: { page: number; total: number; onPage: (page: number) => void; busy: boolean }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 py-3">
      <p className={`text-sm text-muted-foreground ${busy ? "opacity-60" : ""}`}>{from}-{to} of {total}</p>
      <div className="flex items-center gap-2">
        <Button variant="outline" className="h-10" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft /> Previous</Button>
        <span className="text-sm tabular-nums text-muted-foreground">{page} / {pages}</span>
        <Button variant="outline" className="h-10" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ChevronRight /></Button>
      </div>
    </nav>
  );
}
