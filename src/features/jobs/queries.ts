"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api/browser";
import type { JobOut } from "@/lib/api/types";

import { isActive } from "./progress";

export const jobKeys = {
  all: ["jobs"] as const,
  list: ["jobs", "list"] as const,
  detail: (id: string) => ["jobs", "detail", id] as const,
};

const FAST = 4_000; // a run is moving: look often
const SLOW = 30_000; // nothing is running: still notice a run someone else starts

/** Recent runs. Polls quickly while any is active, slowly otherwise. */
export function useJobs() {
  return useQuery({
    queryKey: jobKeys.list,
    queryFn: async () => {
      const { data } = await api.GET("/jobs", { params: { query: { limit: 30 } } });
      if (!data) throw new Error("Could not load runs");
      return data;
    },
    refetchInterval: (query) => (query.state.data?.some(isActive) ? FAST : SLOW),
  });
}

export function useJob(id: string) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: async () => {
      const { data, response } = await api.GET("/jobs/{job_id}", { params: { path: { job_id: id } } });
      if (!data) throw new Error(response.status === 404 ? "This run does not exist" : "Could not load the run");
      return data;
    },
    refetchInterval: (query) => (query.state.data && isActive(query.state.data) ? FAST : false),
  });
}

export type RunSettings = { role: string; pages: number; max_candidates: number; remove_stale: boolean };

export function useStartRun() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (settings: RunSettings): Promise<JobOut> => {
      const { data, error, response } = await api.POST("/jobs", { body: settings });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

export function useJobAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "pause" | "resume" | "cancel" }) => {
      const { data, error, response } = await api.POST(`/jobs/{job_id}/${action}`, { params: { path: { job_id: id } } });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: jobKeys.all }),
    onError: (e) => toast.error(e.message),
  });
}
