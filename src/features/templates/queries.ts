"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage } from "@/lib/api/browser";
import type { TemplateIn } from "@/lib/api/types";

export const templateKeys = {
  all: ["templates"] as const,
  list: (role: string) => ["templates", role] as const,
  placeholders: ["templates", "placeholders"] as const,
  preview: (subject: string, body: string, role: string, login: string, sender: string) => ["templates", "preview", subject, body, role, login, sender] as const,
};

/** Templates usable for a role (its own plus the ones for every role), or all of them. */
export function useTemplates(role: string | null) {
  return useQuery({
    queryKey: templateKeys.list(role ?? ""),
    queryFn: async () => {
      const { data } = await api.GET("/templates", { params: { query: role ? { role } : {} } });
      if (!data) throw new Error("Could not load templates");
      return data;
    },
    staleTime: 30_000,
  });
}

export function usePlaceholders() {
  return useQuery({
    queryKey: templateKeys.placeholders,
    queryFn: async () => {
      const { data } = await api.GET("/templates/placeholders");
      if (!data) throw new Error("Could not load placeholders");
      return data;
    },
    staleTime: Infinity, // a fixed list
  });
}

/** Render unsaved text against a real candidate (or a sample) and report unknown placeholders. */
export function usePreview(input: { subject: string; body: string; role: string; login: string; sender: string }) {
  return useQuery({
    queryKey: templateKeys.preview(input.subject, input.body, input.role, input.login, input.sender),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error, response } = await api.POST("/templates/preview", {
        body: { subject: input.subject, body: input.body, role: input.role || null, login: input.login || null, sender: input.sender },
      });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
  });
}

export function useSaveTemplate(id: string | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: TemplateIn) => {
      const { data, error, response } = id
        ? await api.PUT("/templates/{template_id}", { params: { path: { template_id: id } }, body: input })
        : await api.POST("/templates", { body: input });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: templateKeys.all });
      client.invalidateQueries({ queryKey: ["candidates", "draft"] }); // an edited template changes open drafts
    },
  });
}

export function useDeleteTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { response, error } = await api.DELETE("/templates/{template_id}", { params: { path: { template_id: id } } });
      if (!response.ok) throw new Error(await errorMessage(error, response));
    },
    onSuccess: () => {
      toast.success("Template deleted");
      client.invalidateQueries({ queryKey: templateKeys.all });
      client.invalidateQueries({ queryKey: ["roles"] }); // a deleted default template is cleared on the role
      client.invalidateQueries({ queryKey: ["candidates", "draft"] });
    },
    onError: (e) => toast.error(e.message),
  });
}

export function useSetRoleDefault() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ role, templateId }: { role: string; templateId: string | null }) => {
      const { data, error, response } = await api.PUT("/roles/{name}/default-template", { params: { path: { name: role } }, body: { template_id: templateId } });
      if (!data) throw new Error(await errorMessage(error, response));
      return data;
    },
    onSuccess: () => {
      toast.success("Default template updated");
      client.invalidateQueries({ queryKey: ["roles"] });
      client.invalidateQueries({ queryKey: ["candidates", "draft"] }); // every open draft should use the new default
    },
    onError: (e) => toast.error(e.message),
  });
}

/** A few of a role's candidates, to preview a template against real data. */
export function usePreviewCandidates(role: string) {
  return useQuery({
    queryKey: ["templates", "preview-candidates", role],
    enabled: !!role,
    queryFn: async () => {
      const { data } = await api.GET("/candidates", { params: { query: { role, limit: 10, has_email: true } } });
      return data?.items ?? [];
    },
    staleTime: 60_000,
  });
}
