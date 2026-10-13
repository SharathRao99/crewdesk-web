"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { PAGE_SIZE } from "./constants";

/**
 * On a phone the count sits on its own line and the buttons shrink to arrows, so even "1-25 of 250" and
 * "1 / 10" fit on a 320px screen without wrapping. From 640px up it is one row with words on the buttons.
 */
export function PaginationBar({ page, total, onPage, busy, pageSize = PAGE_SIZE }: { page: number; total: number; onPage: (page: number) => void; busy: boolean; pageSize?: number }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <nav aria-label="Pages" className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className={cn("whitespace-nowrap text-sm text-muted-foreground", busy && "opacity-60")}>{from}-{to} of {total}</p>
      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <Button variant="outline" className="h-10 px-3 sm:px-4" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft /> <span className="hidden sm:inline">Previous</span>
        </Button>
        <span className="min-w-14 whitespace-nowrap text-center text-sm tabular-nums text-muted-foreground" aria-live="polite">{page} / {pages}</span>
        <Button variant="outline" className="h-10 px-3 sm:px-4" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          <span className="hidden sm:inline">Next</span> <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
