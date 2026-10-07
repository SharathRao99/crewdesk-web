"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api/browser";
import type { CandidateDetail, CandidateList, DraftOut, ScreeningOut } from "@/lib/api/types";

import { PAGE_SIZE } from "./constants";
import type { Filters } from "./filters";

export const candidateKeys = {
  all: ["candidates"] as const,
  list: (f: ListParams) => ["candidates", "list", f] as const,
  lists: () => ["candidates", "list"] as const,
  detail: (role: string, login: string) => ["candidates", "detail", role, login] as const,
  events: (role: string, login: string) => ["candidates", "events", role, login] as const,
  draft: (role: string, login: string, templateId: string, sender: string) => ["candidates", "draft", role, login, templateId, sender] as const,
  facets: (role: string) => ["candidates", "facets", role] as const,
  roles: ["roles"] as const,
  me: ["me"] as const,
  screening: (role: string, login: string) => ["candidates", "screening", role, login] as const,
  templates: (role: string) => ["templates", role] as const,
};

export type ListParams = Pick<Filters, "q" | "status" | "min" | "email" | "phone" | "linkedin" | "portfolio" | "loc" | "sort" | "order" | "page" | "answered" | "budget"> & { role: string };

/** The query string the API expects, from the URL-backed filters. */
export function listQuery(f: ListParams) {
  return {
    role: f.role,
    q: f.q || undefined,
    status: f.status ?? undefined,
    min_score: f.min || undefined,
    location: f.loc || undefined,
    has_email: f.email || undefined,
    has_phone: f.phone || undefined,
    has_linkedin: f.linkedin || undefined,
    has_portfolio: f.portfolio || undefined,
    answered: f.answered ? f.answered === "yes" : undefined,
    budget: f.budget ?? undefined,
    sort: f.sort,
    order: f.order,
    limit: PAGE_SIZE,
    skip: (f.page - 1) * PAGE_SIZE,
  };
}

export function useRoles() {
  return useQuery({
    queryKey: candidateKeys.roles,
    queryFn: async () => {
      const { data } = await api.GET("/roles");
      if (!data) throw new Error("Could not load roles");
      return data;
    },
    staleTime: 60_000,
  });
}

export function useCandidateList(params: ListParams | null) {
  return useQuery({
    queryKey: candidateKeys.list(params ?? ({} as ListParams)),
    enabled: params !== null,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error, response } = await api.GET("/candidates", { params: { query: listQuery(params!) } });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
  });
}

export function useFacets(role: string | null) {
  return useQuery({
    queryKey: candidateKeys.facets(role ?? ""),
    enabled: !!role,
    queryFn: async () => {
      const { data } = await api.GET("/candidates/facets", { params: { query: { role: role! } } });
      if (!data) throw new Error("Could not load counts");
      return data;
    },
  });
}

export function useCandidate(role: string | undefined, login: string | undefined) {
  return useQuery({
    queryKey: candidateKeys.detail(role ?? "", login ?? ""),
    enabled: !!role && !!login,
    queryFn: async () => {
      const { data, response } = await api.GET("/candidates/{role}/{login}", { params: { path: { role: role!, login: login! } } });
      if (!data) throw new Error(response.status === 404 ? "This candidate no longer exists" : "Could not load the candidate");
      return data;
    },
  });
}

export function useEvents(role: string | undefined, login: string | undefined) {
  return useQuery({
    queryKey: candidateKeys.events(role ?? "", login ?? ""),
    enabled: !!role && !!login,
    queryFn: async () => {
      const { data } = await api.GET("/candidates/{role}/{login}/events", { params: { path: { role: role!, login: login! } } });
      if (!data) throw new Error("Could not load history");
      return data;
    },
  });
}

/** The rendered email for one candidate; the server fills in the placeholders. */
export function useDraft(role: string | undefined, login: string | undefined, templateId: string, sender: string) {
  return useQuery({
    queryKey: candidateKeys.draft(role ?? "", login ?? "", templateId, sender),
    enabled: !!role && !!login,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<DraftOut> => {
      const { data, error, response } = await api.POST("/candidates/{role}/{login}/draft", {
        params: { path: { role: role!, login: login! } },
        body: { template_id: templateId || null, sender },
      });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
  });
}

type Patch = { role: string; login: string; status?: string; notes?: string };

/** Change status and/or notes. The screen updates at once and rolls back if the server refuses. */
export function useUpdateCandidate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ role, login, ...body }: Patch) => {
      const { data, error, response } = await api.PATCH("/candidates/{role}/{login}", { params: { path: { role, login } }, body });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: candidateKeys.all });
      const previousLists = client.getQueriesData<CandidateList>({ queryKey: candidateKeys.lists() });
      const previousDetail = client.getQueryData<CandidateDetail>(candidateKeys.detail(patch.role, patch.login));

      client.setQueriesData<CandidateList>({ queryKey: candidateKeys.lists() }, (old) =>
        old && patch.status
          ? { ...old, items: old.items.map((i) => (i.role === patch.role && i.login === patch.login ? { ...i, status: patch.status! } : i)) }
          : old,
      );
      client.setQueryData<CandidateDetail>(candidateKeys.detail(patch.role, patch.login), (old) =>
        old ? { ...old, ...(patch.status ? { status: patch.status } : {}), ...(patch.notes !== undefined ? { notes: patch.notes } : {}) } : old,
      );
      return { previousLists, previousDetail };
    },
    onError: (error, patch, context) => {
      context?.previousLists.forEach(([key, value]) => client.setQueryData(key, value));
      if (context?.previousDetail) client.setQueryData(candidateKeys.detail(patch.role, patch.login), context.previousDetail);
      toast.error(error.message);
    },
    onSettled: (_data, _error, patch) => {
      client.invalidateQueries({ queryKey: candidateKeys.lists() });
      client.invalidateQueries({ queryKey: candidateKeys.detail(patch.role, patch.login) });
      client.invalidateQueries({ queryKey: candidateKeys.events(patch.role, patch.login) });
      client.invalidateQueries({ queryKey: ["candidates", "facets"] });
    },
  });
}


export function useMe() {
  return useQuery({
    queryKey: candidateKeys.me,
    queryFn: async () => {
      const { data } = await api.GET("/me");
      if (!data) throw new Error("Could not load your account");
      return data;
    },
    staleTime: 5 * 60_000,
  });
}

/** The candidate's form link or answers, and whether they fit the role's budget. */
export function useScreening(role: string | undefined, login: string | undefined) {
  return useQuery({
    queryKey: candidateKeys.screening(role ?? "", login ?? ""),
    enabled: !!role && !!login,
    queryFn: async (): Promise<ScreeningOut> => {
      const { data } = await api.GET("/candidates/{role}/{login}/screening", { params: { path: { role: role!, login: login! } } });
      if (!data) throw new Error("Could not load the form status");
      return data;
    },
  });
}

/** Cancel the open link (if any) and make a new one. */
export function useNewScreeningLink() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ role, login }: { role: string; login: string }) => {
      const { data, error, response } = await api.POST("/candidates/{role}/{login}/screening-link", { params: { path: { role, login } } });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onSuccess: (_d, { role, login }) => {
      client.invalidateQueries({ queryKey: candidateKeys.screening(role, login) });
      client.invalidateQueries({ queryKey: ["candidates", "draft"] }); // drafts carry the link
    },
    onError: (e) => toast.error(e.message),
  });
}

/** Permanently remove a candidate and everything held about them. Administrators only. */
export function useDeleteCandidate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ role, login }: { role: string; login: string }) => {
      const { response, error } = await api.DELETE("/candidates/{role}/{login}", { params: { path: { role, login } } });
      if (!response.ok) throw new Error(await errorMessage(error, response));
    },
    onSuccess: () => {
      toast.success("Candidate deleted");
      client.invalidateQueries({ queryKey: candidateKeys.all });
      client.invalidateQueries({ queryKey: candidateKeys.roles });
    },
    onError: (e) => toast.error(e.message),
  });
}
