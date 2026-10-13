"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { api, errorMessage } from "@/lib/api/browser";
import type { BalancesOut, EmployeeOut, HolidayOut, LeaveList, PolicyOut } from "@/lib/api/types";

import { peopleKeys } from "./keys";

async function check<T>(result: { data?: T; error?: unknown; response: Response }): Promise<T> {
  if (result.data === undefined) throw new Error(await errorMessage(result.error, result.response));
  return result.data;
}

// What an employee sees about themselves. The API decides who "me" is from the login, never from anything sent here.
export const useMyProfile = () => useQuery({ queryKey: peopleKeys.me, queryFn: async (): Promise<EmployeeOut> => check(await api.GET("/people/me")) });

export const useMyBalances = (year: number | null) =>
  useQuery({
    queryKey: peopleKeys.meBalances(year),
    queryFn: async (): Promise<BalancesOut> => check(await api.GET("/people/me/balances", { params: { query: year === null ? {} : { year } } })),
    placeholderData: keepPreviousData,
  });

export const useMyLeave = (page: number, status: string) =>
  useQuery({
    queryKey: peopleKeys.meLeave(page, status),
    queryFn: async (): Promise<LeaveList> => check(await api.GET("/people/me/leave", { params: { query: { page, page_size: 25, status } } })),
    placeholderData: keepPreviousData,
  });

export const useMyHolidays = (year: number) =>
  useQuery({
    queryKey: peopleKeys.meHolidays(year),
    queryFn: async (): Promise<HolidayOut[]> => check(await api.GET("/people/me/holidays", { params: { query: { year } } })),
    placeholderData: keepPreviousData,
  });

export const useMyPolicy = () => useQuery({ queryKey: peopleKeys.mePolicy, queryFn: async (): Promise<PolicyOut> => check(await api.GET("/people/me/policy")) });
