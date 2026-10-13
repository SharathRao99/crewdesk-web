"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, errorMessage } from "@/lib/api/browser";
import type { LeavePreviewOut, RequestList, RequestOut, RequestSummary, RoutingOut } from "@/lib/api/types";

import { peopleKeys } from "./keys";

async function check<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.data === undefined) throw new Error(await errorMessage(result.error, result.response));
  return result.data;
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: peopleKeys.all });
}

// ----- for the people who decide (HR, and reporting managers) -----

/** How many requests wait for this person. Quietly empty for everyone who does not decide (the API answers 403). */
export const useRequestSummary = () =>
  useQuery({
    queryKey: peopleKeys.requestsSummary,
    queryFn: async (): Promise<RequestSummary> => check(await api.GET("/people/requests/summary")),
    refetchInterval: 60_000,
    retry: false,
  });

export const useRequestList = (status: string, page: number) =>
  useQuery({
    queryKey: peopleKeys.requestsList(status, page),
    queryFn: async (): Promise<RequestList> => check(await api.GET("/people/requests", { params: { query: { status, page, page_size: 25 } } })),
    placeholderData: keepPreviousData,
  });

export function useApprove() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, allow_over_balance, note }: { id: string; allow_over_balance: boolean; note: string | null }): Promise<RequestOut> =>
      check(await api.POST("/people/requests/{request_id}/approve", { params: { path: { request_id: id } }, body: { allow_over_balance, note } })),
    onSuccess: refresh,
  });
}

export function useReject() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }): Promise<RequestOut> =>
      check(await api.POST("/people/requests/{request_id}/reject", { params: { path: { request_id: id } }, body: { note } })),
    onSuccess: refresh,
  });
}

// ----- for the employee -----

export const useMyRequests = (status = "") =>
  useQuery({ queryKey: peopleKeys.myRequests(status), queryFn: async (): Promise<RequestOut[]> => check(await api.GET("/people/me/requests", { params: { query: { status } } })) });

export const useRouting = () => useQuery({ queryKey: peopleKeys.routing, queryFn: async (): Promise<RoutingOut> => check(await api.GET("/people/me/request-routing")) });

export function usePreviewMyRequest(body: { type_id: string; start_date: string; end_date?: string; day_part: string } | null) {
  return useQuery({
    queryKey: ["people", "me", "requests", "preview", body],
    queryFn: async (): Promise<LeavePreviewOut> => check(await api.POST("/people/me/leave-requests/preview", { body: body! })),
    enabled: body !== null,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useRequestLeave() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (body: { type_id: string; start_date: string; end_date: string | null; day_part: string; reason: string | null }): Promise<RequestOut> =>
      check(await api.POST("/people/me/leave-requests", { body })),
    onSuccess: refresh,
  });
}

export function useRequestNoticeChange() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (body: { last_working_day: string; reason: string }): Promise<RequestOut> => check(await api.POST("/people/me/notice-requests", { body })),
    onSuccess: refresh,
  });
}

export function useCancelMyRequest() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (id: string): Promise<RequestOut> => check(await api.POST("/people/me/requests/{request_id}/cancel", { params: { path: { request_id: id } } })),
    onSuccess: refresh,
  });
}
