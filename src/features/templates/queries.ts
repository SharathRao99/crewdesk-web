"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/browser";

export function useTemplates(role: string | null) {
  return useQuery({
    queryKey: ["templates", role ?? ""],
    queryFn: async () => {
      const { data } = await api.GET("/templates", { params: { query: role ? { role } : {} } });
      if (!data) throw new Error("Could not load templates");
      return data;
    },
    staleTime: 30_000,
  });
}
