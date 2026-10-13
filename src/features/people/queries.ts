"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, errorMessage } from "@/lib/api/browser";
import type { EmployeeIn as CreateBody, EmployeeList, EmployeeOut, EmployeePatch as PatchBody } from "@/lib/api/types";

import { peopleKeys } from "./keys";
import { listQuery, type ListParams } from "./schema";

async function check<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.data === undefined) throw new Error(await errorMessage(result.error, result.response));
  return result.data;
}

export const fetchEmployees = async (p: ListParams): Promise<EmployeeList> =>
  check(await api.GET("/people/employees", { params: { query: listQuery(p) } }));

export const useEmployeeList = (p: ListParams) =>
  useQuery({ queryKey: peopleKeys.list(p), queryFn: () => fetchEmployees(p), placeholderData: keepPreviousData });

export const useEmployee = (id: string) =>
  useQuery({ queryKey: peopleKeys.detail(id), queryFn: async () => check(await api.GET("/people/employees/{employee_id}", { params: { path: { employee_id: id } } })) });

export const useEmployeeOptions = () =>
  useQuery({ queryKey: peopleKeys.options, queryFn: async () => check(await api.GET("/people/employees/options")), staleTime: 60_000 });

export function useCreateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateBody): Promise<EmployeeOut> => check(await api.POST("/people/employees", { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: peopleKeys.all }),
  });
}

export function useUpdateEmployee(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: PatchBody): Promise<EmployeeOut> =>
      check(await api.PATCH("/people/employees/{employee_id}", { params: { path: { employee_id: id } }, body })),
    onSuccess: (employee) => {
      qc.setQueryData(peopleKeys.detail(id), employee);
      return qc.invalidateQueries({ queryKey: peopleKeys.all });
    },
  });
}
