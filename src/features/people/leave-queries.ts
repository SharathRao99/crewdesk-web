"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, errorMessage } from "@/lib/api/browser";
import type {
  AdjustmentIn, AdjustmentOut, BalancesOut, HolidayIn, HolidayOut, LeaveIn, LeaveList, LeaveOut, LeavePreviewOut,
  LeaveTypeIn, LeaveTypeOut, LeaveTypePatch, LoginLinkOut, PolicyOut, PolicyPatch,
} from "@/lib/api/types";

import { peopleKeys } from "./keys";
import { leaveListQuery, type LeaveListParams } from "./leave-schema";

async function check<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.data === undefined) throw new Error(await errorMessage(result.error, result.response));
  return result.data;
}

/** After anything that changes leave, balances or an employee's dates, everything derived from it is stale. */
function useRefreshPeople() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: peopleKeys.all });
}

// ----- policy and leave types -----

export const usePolicy = () => useQuery({ queryKey: peopleKeys.policy, queryFn: async () => check(await api.GET("/people/policy")) });

export function useSavePolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: PolicyPatch): Promise<PolicyOut> => check(await api.PATCH("/people/policy", { body })),
    onSuccess: (policy) => { qc.setQueryData(peopleKeys.policy, policy); return qc.invalidateQueries({ queryKey: peopleKeys.all }); },
  });
}

export const useLeaveTypes = () =>
  useQuery({ queryKey: peopleKeys.leaveTypes, queryFn: async () => check(await api.GET("/people/leave-types", { params: { query: { include_inactive: true } } })) });

export function useCreateLeaveType() {
  const refresh = useRefreshPeople();
  return useMutation({ mutationFn: async (body: LeaveTypeIn): Promise<LeaveTypeOut> => check(await api.POST("/people/leave-types", { body })), onSuccess: refresh });
}

export function useUpdateLeaveType() {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: LeaveTypePatch }): Promise<LeaveTypeOut> =>
      check(await api.PATCH("/people/leave-types/{type_id}", { params: { path: { type_id: id } }, body })),
    onSuccess: refresh,
  });
}

// ----- holidays -----

export const useHolidays = (year: number) =>
  useQuery({ queryKey: peopleKeys.holidays(year), queryFn: async () => check(await api.GET("/people/holidays", { params: { query: { year } } })), placeholderData: keepPreviousData });

export function useCreateHoliday() {
  const refresh = useRefreshPeople();
  return useMutation({ mutationFn: async (body: HolidayIn): Promise<HolidayOut> => check(await api.POST("/people/holidays", { body })), onSuccess: refresh });
}

export function useUpdateHoliday() {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Partial<HolidayIn> }): Promise<HolidayOut> =>
      check(await api.PATCH("/people/holidays/{holiday_id}", { params: { path: { holiday_id: id } }, body })),
    onSuccess: refresh,
  });
}

export function useDeleteHoliday() {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async (id: string) => {
      const { response, error } = await api.DELETE("/people/holidays/{holiday_id}", { params: { path: { holiday_id: id } } });
      if (!response.ok) throw new Error(await errorMessage(error, response));
    },
    onSuccess: refresh,
  });
}

// ----- leave records -----

export const useLeaveList = (p: LeaveListParams) =>
  useQuery({
    queryKey: peopleKeys.leaveList(p),
    queryFn: async (): Promise<LeaveList> => check(await api.GET("/people/leave", { params: { query: leaveListQuery(p) } })),
    placeholderData: keepPreviousData,
  });

export const useLeave = (id: string) =>
  useQuery({ queryKey: peopleKeys.leaveDetail(id), queryFn: async () => check(await api.GET("/people/leave/{leave_id}", { params: { path: { leave_id: id } } })) });

export function useLeavePreview(body: { employee_id: string; type_id: string; start_date: string; end_date?: string; day_part: string } | null) {
  return useQuery({
    queryKey: ["people", "leave", "preview", body],
    queryFn: async (): Promise<LeavePreviewOut> => check(await api.POST("/people/leave/preview", { body: body! })),
    enabled: body !== null,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useRecordLeave() {
  const refresh = useRefreshPeople();
  return useMutation({ mutationFn: async (body: LeaveIn): Promise<LeaveOut> => check(await api.POST("/people/leave", { body })), onSuccess: refresh });
}

export function useUpdateLeave(id: string) {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async (body: { reason?: string | null; note?: string | null; approved_by_id?: string | null }): Promise<LeaveOut> =>
      check(await api.PATCH("/people/leave/{leave_id}", { params: { path: { leave_id: id } }, body })),
    onSuccess: refresh,
  });
}

export function useCancelLeave(id: string) {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async (reason: string | null): Promise<LeaveOut> =>
      check(await api.POST("/people/leave/{leave_id}/cancel", { params: { path: { leave_id: id } }, body: { reason } })),
    onSuccess: refresh,
  });
}

// ----- balances, adjustments, probation, notice -----

export const useBalances = (employeeId: string, year: number | null) =>
  useQuery({
    queryKey: peopleKeys.balances(employeeId, year),
    queryFn: async (): Promise<BalancesOut> =>
      check(await api.GET("/people/employees/{employee_id}/balances", { params: { path: { employee_id: employeeId }, query: year === null ? {} : { year } } })),
    enabled: Boolean(employeeId),
    placeholderData: keepPreviousData,
  });

export const useAdjustments = (employeeId: string) =>
  useQuery({
    queryKey: peopleKeys.adjustments(employeeId),
    queryFn: async (): Promise<AdjustmentOut[]> => check(await api.GET("/people/employees/{employee_id}/leave-adjustments", { params: { path: { employee_id: employeeId } } })),
  });

export function useAdjust(employeeId: string) {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async (body: AdjustmentIn): Promise<AdjustmentOut> =>
      check(await api.POST("/people/employees/{employee_id}/leave-adjustments", { params: { path: { employee_id: employeeId } }, body })),
    onSuccess: refresh,
  });
}

/** One hook for the four life-cycle actions on an employee; each returns the updated employee. */
export function useLifecycle(employeeId: string) {
  const refresh = useRefreshPeople();
  const path = { params: { path: { employee_id: employeeId } } } as const;
  return {
    extendProbation: useMutation({
      mutationFn: async (body: { new_end_date: string; reason: string }) => check(await api.POST("/people/employees/{employee_id}/probation/extend", { ...path, body })),
      onSuccess: refresh,
    }),
    confirm: useMutation({
      mutationFn: async (confirmed_on: string | null) => check(await api.POST("/people/employees/{employee_id}/probation/confirm", { ...path, body: { confirmed_on } })),
      onSuccess: refresh,
    }),
    giveNotice: useMutation({
      mutationFn: async (body: { given_on: string; note: string | null }) => check(await api.POST("/people/employees/{employee_id}/notice", { ...path, body })),
      onSuccess: refresh,
    }),
    adjustNotice: useMutation({
      mutationFn: async (body: { last_working_day: string; reason: string; requested_by: string }) => check(await api.PATCH("/people/employees/{employee_id}/notice", { ...path, body })),
      onSuccess: refresh,
    }),
    withdrawNotice: useMutation({
      mutationFn: async () => check(await api.DELETE("/people/employees/{employee_id}/notice", path)),
      onSuccess: refresh,
    }),
  };
}

// ----- employee login -----

export function useLoginLink(employeeId: string) {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async (): Promise<LoginLinkOut> => check(await api.POST("/people/employees/{employee_id}/login-link", { params: { path: { employee_id: employeeId } } })),
    onSuccess: refresh,
  });
}

export function useDisableLogin(employeeId: string) {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: async () => check(await api.POST("/people/employees/{employee_id}/login/disable", { params: { path: { employee_id: employeeId } } })),
    onSuccess: refresh,
  });
}
