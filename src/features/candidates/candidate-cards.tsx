"use client";

import { MapPin } from "lucide-react";

import type { CandidateListItem } from "@/lib/api/types";

import { ContactLines, Expectation, LinkChips, PreferredBadge, ScoreBadge, StatusSelect } from "./ui-bits";

/** The phone layout: one card per candidate, same data and actions as the table row. */
export function CandidateCards({
  rows, onOpen, onStatus,
}: { rows: CandidateListItem[] | undefined; onOpen: (c: CandidateListItem) => void; onStatus: (c: CandidateListItem, status: string) => void }) {
  return (
    <ul className="flex flex-col gap-3">
      {(rows ?? []).map((c) => (
        <li key={`${c.role}:${c.login}`} className="rounded-lg border bg-card p-3">
          <div className="flex items-start justify-between gap-3">
            <button type="button" onClick={() => onOpen(c)} aria-label={c.name || c.login} className="min-w-0 text-left">
              <div className="truncate text-base font-semibold text-primary">{c.name || c.login}</div>
              <div className="truncate text-xs text-muted-foreground">@{c.login}{c.company ? ` · ${c.company}` : ""}</div>
            </button>
            <ScoreBadge score={c.score} />
          </div>
          {c.location && (
            <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{c.location}</span>
              {c.est_years != null && <span className="shrink-0">· ~{c.est_years}y</span>}
            </div>
          )}
          {c.preferred && <div className="mt-1"><PreferredBadge /></div>}
          {c.repos.length > 0 && <div className="mt-1 truncate text-xs text-muted-foreground">{c.repos.slice(0, 3).join(", ")}</div>}
          <div className="mt-2"><ContactLines email={c.email} phone={c.phone} /></div>
          {c.screening && <div className="mt-2 rounded-md bg-muted/50 p-2"><Expectation item={c} /></div>}
          <LinkChips c={c} className="mt-2" />
          <div className="mt-3">
            <StatusSelect value={c.status} label={`Status for ${c.name || c.login}`} onChange={(s) => onStatus(c, s)} className="data-[size=sm]:h-10" />
          </div>
        </li>
      ))}
    </ul>
  );
}
