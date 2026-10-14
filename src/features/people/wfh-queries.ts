"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, errorMessage } from "@/lib/api/browser";
import type { RequestOut, WfhList, WfhMine, WfhOut, WfhPreviewOut, WfhSummary } from "@/lib/api/types";

import { peopleKeys } from "./keys";

async function check<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.data === undefined) throw new Error(await errorMessage(result.error, result.response));
  return result.data;
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: peopleKeys.all });
}

// ----- for HR and managers -----

export const useWfhSummary = (month: string) =>
  useQuery({ queryKey: peopleKeys.wfhSummary(month), queryFn: async (): Promise<WfhSummary> => check(await api.GET("/people/wfh/summary", { params: { query: { month } } })), placeholderData: keepPreviousData });

export const useWfhList = (month: string, employeeId: string, page: number) =>
  useQuery({
    queryKey: peopleKeys.wfhList(month, employeeId, page),
    queryFn: async (): Promise<WfhList> => check(await api.GET("/people/wfh", { params: { query: { month, employee_id: employeeId, page, page_size: 25 } } })),
    placeholderData: keepPreviousData,
  });

export function usePreviewWfhRecord(body: { employee_id: string; start_date: string; end_date?: string; day_part: string } | null) {
  return useQuery({
    queryKey: ["people", "wfh", "preview", body],
    queryFn: async (): Promise<WfhPreviewOut> => check(await api.POST("/people/wfh/preview", { body: body! })),
    enabled: body !== null, retry: false, placeholderData: keepPreviousData,
  });
}

export function useRecordWfh() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (body: { employee_id: string; start_date: string; end_date: string | null; day_part: string; reason: string | null; note: string | null; approved_by_id: string | null; allow_over_limit: boolean }): Promise<WfhOut> =>
      check(await api.POST("/people/wfh", { body })),
    onSuccess: refresh,
  });
}

export function useCancelWfh() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string | null }): Promise<WfhOut> =>
      check(await api.POST("/people/wfh/{record_id}/cancel", { params: { path: { record_id: id } }, body: { reason } })),
    onSuccess: refresh,
  });
}

// ----- for the employee -----

export const useMyWfh = (month: string) =>
  useQuery({ queryKey: peopleKeys.wfhMine(month), queryFn: async (): Promise<WfhMine> => check(await api.GET("/people/me/wfh", { params: { query: { month } } })), placeholderData: keepPreviousData });

export function usePreviewMyWfh(body: { start_date: string; end_date?: string; day_part: string } | null) {
  return useQuery({
    queryKey: ["people", "me", "wfh", "preview", body],
    queryFn: async (): Promise<WfhPreviewOut> => check(await api.POST("/people/me/wfh-requests/preview", { body: body! })),
    enabled: body !== null, retry: false, placeholderData: keepPreviousData,
  });
}

export function useRequestWfh() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (body: { start_date: string; end_date: string | null; day_part: string; reason: string | null }): Promise<RequestOut> =>
      check(await api.POST("/people/me/wfh-requests", { body })),
    onSuccess: refresh,
  });
}
