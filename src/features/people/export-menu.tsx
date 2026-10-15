"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";

import { buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type ExportSet = { label: string; path: string; params?: Record<string, string | number | null | undefined> };

/** The address of one download. The browser asks for it with the signed-in cookie; the server decides what the person may have. */
export function exportHref(set: ExportSet, format: "xlsx" | "csv") {
  const query = new URLSearchParams({ format });
  for (const [key, value] of Object.entries(set.params ?? {})) if (value !== null && value !== undefined && value !== "") query.set(key, String(value));
  return `/api/backend${set.path}?${query}`;
}

/** An Export button that lists what can be downloaded, each as Excel or CSV. */
export function ExportMenu({ sets, className }: { sets: ExportSet[]; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(buttonVariants({ variant: "outline" }), "h-10", className)}><Download /> Export</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {sets.map((set, i) => (
          <div key={set.path}>
            {i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
              <DropdownMenuLabel>{set.label}</DropdownMenuLabel>
              {(["xlsx", "csv"] as const).map((format) => (
                <DropdownMenuItem key={format} className="min-h-10" render={<a href={exportHref(set, format)} download />} onClick={() => toast("Preparing your file.")}>
                  <Download /> {format === "xlsx" ? "Excel (.xlsx)" : "CSV (.csv)"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
