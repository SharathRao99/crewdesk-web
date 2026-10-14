"use client";

import { useCallback, useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CandidateListItem } from "@/lib/api/types";

import { CandidateCards } from "./candidate-cards";
import { CandidateTable } from "./candidate-table";
import type { SORTS } from "./constants";
import { DetailSheet } from "./detail-sheet";
import { FilterBar } from "./filter-bar";
import { decodeCandidate, encodeCandidate, useCandidateFilters } from "./filters";
import { useOutreachStore } from "./outreach-store";
import { PaginationBar } from "./pagination-bar";
import { useCandidateList, useFacets, useRoles, useUpdateCandidate, type ListParams } from "./queries";

export function CandidatesPage() {
  const [f, setF] = useCandidateFilters();
  const roles = useRoles();
  const update = useUpdateCandidate();

  const role = f.role ?? (roles.data?.find((r) => r.candidates > 0) ?? roles.data?.[0])?.name ?? null;
  const params: ListParams | null = role ? { role, q: f.q, status: f.status, min: f.min, email: f.email, phone: f.phone, linkedin: f.linkedin, portfolio: f.portfolio, loc: f.loc, sort: f.sort, order: f.order, page: f.page, answered: f.answered, budget: f.budget } : null;
  const list = useCandidateList(params);
  const facets = useFacets(role);
  const rows = list.data?.items;
  // Only the default view (best score first) lists preferred places first; any other sort is exactly what was chosen.
  const preferred = roles.data?.find((r) => r.name === role)?.preferred_locations ?? [];
  const showsPreferredFirst = preferred.length > 0 && f.sort === "score" && f.order === "desc";
  const preferredPlaces = preferred.length <= 1 ? preferred.join("") : `${preferred.slice(0, -1).join(", ")} or ${preferred[preferred.length - 1]}`;
  const open = decodeCandidate(f.c);

  const onOpen = useCallback((c: CandidateListItem) => setF({ c: encodeCandidate(c.role, c.login) }), [setF]);
  const onStatus = useCallback((c: CandidateListItem, status: string) => update.mutate({ role: c.role, login: c.login, status }), [update]);
  const onSort = useCallback(
    (sort: (typeof SORTS)[number]) => setF({ sort, order: sort === f.sort && f.order === "desc" ? "asc" : "desc", page: 1 }),
    [f.sort, f.order, setF],
  );

  // Previous/next inside the open panel follow the order of the current page.
  const index = open && rows ? rows.findIndex((r) => r.role === open.role && r.login === open.login) : -1;
  const step = useCallback(
    (delta: 1 | -1) => {
      const next = rows?.[index + delta];
      if (next) setF({ c: encodeCandidate(next.role, next.login) }, { history: "replace" });
    },
    [rows, index, setF],
  );
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select, [role=combobox]")) return;
      if (e.key === "j") step(1);
      if (e.key === "k") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step]);

  const exportFile = (format: "xlsx" | "csv") => {
    if (!role) return;
    const { sender, templateByRole } = useOutreachStore.getState();
    const query = new URLSearchParams({ role, format, require: "contact" });
    if (f.status) query.set("status", f.status);
    if (f.min) query.set("min_score", String(f.min));
    if (f.q) query.set("q", f.q);
    if (f.loc) query.set("location", f.loc);
    if (templateByRole[role]) query.set("template_id", templateByRole[role]);
    if (sender.trim()) query.set("sender", sender.trim());
    const link = document.createElement("a"); // a plain download: the browser keeps the page and saves the file
    link.href = `/api/backend/export?${query}`;
    link.click();
    toast("Preparing your file. Only people with an email or phone number are included.");
  };

  if (roles.isError) return <ErrorState onRetry={() => roles.refetch()} />;
  if (roles.data && roles.data.length === 0) return <NoRoles />;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Candidates</h1>
        <p className="text-sm text-muted-foreground">Public GitHub profiles scored against your role. Experience is an estimate.</p>
        {showsPreferredFirst && (
          <p className="mt-1 text-sm">People in {preferredPlaces} are listed first, then everyone else, each group by score.</p>
        )}
      </div>

      {roles.data && role && (
        <FilterBar roles={roles.data} role={role} facets={facets.data} onExport={exportFile} exportable={(list.data?.total ?? 0) > 0} />
      )}

      {list.isError ? (
        <ErrorState onRetry={() => list.refetch()} />
      ) : !rows ? (
        <div className="flex flex-col gap-2" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center">
          <p className="font-medium">No candidates match these filters</p>
          <p className="mt-1 text-sm text-muted-foreground">Try fewer filters, or reset them.</p>
        </div>
      ) : (
        <>
          <div className="hidden lg:block"><CandidateTable rows={rows} sort={f.sort} order={f.order} onSort={onSort} onOpen={onOpen} onStatus={onStatus} /></div>
          <div className="lg:hidden"><CandidateCards rows={rows} onOpen={onOpen} onStatus={onStatus} /></div>
          <PaginationBar page={f.page} total={list.data?.total ?? 0} busy={list.isFetching} onPage={(page) => { setF({ page }); window.scrollTo({ top: 0 }); }} />
        </>
      )}

      <DetailSheet target={open} onClose={() => setF({ c: null })} onStep={step} canStep={{ prev: index > 0, next: index >= 0 && index < (rows?.length ?? 0) - 1 }} />
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-lg border py-12 text-center">
      <p className="font-medium">Could not load candidates</p>
      <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
      <Button className="mt-4 h-10" onClick={onRetry}>Try again</Button>
    </div>
  );
}

function NoRoles() {
  return (
    <div className="mx-auto max-w-md rounded-lg border border-dashed py-12 text-center">
      <p className="font-medium">No roles yet</p>
      <p className="mt-1 px-4 text-sm text-muted-foreground">Ask an administrator to add a role, then the candidates found for it will appear here.</p>
    </div>
  );
}
