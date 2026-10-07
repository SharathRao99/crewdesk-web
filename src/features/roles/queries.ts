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
