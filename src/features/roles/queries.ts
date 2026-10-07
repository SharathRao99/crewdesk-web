"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api/browser";

type Budget = { min: number | null; max: number; stretch_max: number | null };

function useBudgetMutation<T>(call: (input: T) => Promise<{ ok: boolean; error?: unknown; response: Response }>, done: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      const { ok, error, response } = await call(input);
      if (!ok) throw new Error(await errorMessage(error, response));
    },
    onSuccess: () => {
      toast.success(done);
      client.invalidateQueries({ queryKey: ["roles"] });
      client.invalidateQueries({ queryKey: ["candidates"] }); // every verdict follows the budget
    },
  });
}

export const useSetBudget = () =>
  useBudgetMutation(async ({ role, budget }: { role: string; budget: Budget }) => {
    const r = await api.PUT("/roles/{name}/budget", { params: { path: { name: role } }, body: budget });
    return { ok: !!r.data, error: r.error, response: r.response };
  }, "Budget saved");

export const useClearBudget = () =>
  useBudgetMutation(async (role: string) => {
    const r = await api.DELETE("/roles/{name}/budget", { params: { path: { name: role } } });
    return { ok: !!r.data, error: r.error, response: r.response };
  }, "Budget removed");

import { useQuery } from "@tanstack/react-query";

import type { RoleDefinition, RoleDefinitionOut } from "@/lib/api/types";

/** One role's full rules, for the editor. */
export function useRoleDefinition(name: string | null) {
  return useQuery({
    queryKey: ["roles", "definition", name],
    enabled: !!name,
    queryFn: async (): Promise<RoleDefinitionOut> => {
      const { data, response } = await api.GET("/roles/{name}", { params: { path: { name: name! } } });
      if (!data) throw new Error(response.status === 404 ? "This role does not exist" : "Could not load the role");
      return data;
    },
  });
}

export function useSaveRole(name: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: RoleDefinition): Promise<RoleDefinitionOut> => {
      const { data, error, response } = name
        ? await api.PUT("/roles/{name}", { params: { path: { name } }, body })
        : await api.POST("/roles", { body });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["roles"] });
      client.invalidateQueries({ queryKey: ["candidates"] }); // verdicts follow the budget
    },
  });
}
