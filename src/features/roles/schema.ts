import { z } from "zod";

import type { RoleDefinition, RoleDefinitionOut } from "@/lib/api/types";

// Numbers are typed as text so a field can be empty or half-typed; they are converted when saving.
const whole = (label: string, min: number, max: number) =>
  z.string().trim().refine((v) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max, `${label}: a whole number from ${min} to ${max}`);
const amount = z.string().trim().refine((v) => v === "" || /^\d{1,3}(\.\d{1,2})?$/.test(v), "Use digits only, like 15 or 15.5");

export const roleSchema = z
  .object({
    name: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/, "3 to 50 characters: lowercase letters, digits and hyphens, like laravel-dev-pune"),
    role_title: z.string().trim().max(80, "Keep the title under 80 characters"),
    languages: z.array(z.string()).min(1, "Add at least one language").max(5, "Five languages at most"),
    keywords: z.array(z.string()).max(15, "Fifteen keywords at most"),
    locations: z.array(z.string()).min(1, "Add at least one place").max(30, "Thirty places at most"),
    exclude_locations: z.array(z.string()).max(30, "Thirty places at most"),
    preferred_locations: z.array(z.string()).max(10, "Ten places at most"),
    min_years: whole("Minimum", 0, 50),
    max_years: whole("Maximum", 0, 50),
    min_public_repos: whole("Public repos", 0, 100),
    active_within_months: whole("Months", 1, 60),
    share_percent: whole("Share", 0, 100),
    min_keyword_repos: whole("Repos", 0, 20),
    manifest_file: z.string().trim().max(60),
    manifest_contains: z.array(z.string()).max(5),
    budget_min: amount,
    budget_max: amount,
    budget_stretch: amount,
  })
  .superRefine((v, ctx) => {
    if (/^\d+$/.test(v.min_years) && /^\d+$/.test(v.max_years) && Number(v.min_years) > Number(v.max_years)) {
      ctx.addIssue({ code: "custom", path: ["max_years"], message: "The maximum cannot be below the minimum" });
    }
    const [lo, hi, st] = [v.budget_min, v.budget_max, v.budget_stretch].map((s) => (s === "" ? null : Number(s)));
    if ((lo !== null || st !== null) && hi === null) ctx.addIssue({ code: "custom", path: ["budget_max"], message: "Enter the most you can pay, or clear the other budget fields" });
    if (hi !== null && hi <= 0) ctx.addIssue({ code: "custom", path: ["budget_max"], message: "Must be above 0" });
    if (lo !== null && hi !== null && lo > hi) ctx.addIssue({ code: "custom", path: ["budget_min"], message: "The lowest amount cannot be above the most you can pay" });
    if (st !== null && hi !== null && st < hi) ctx.addIssue({ code: "custom", path: ["budget_stretch"], message: "The stretch limit must be at or above the most you can pay" });
    if ((v.manifest_file === "") !== (v.manifest_contains.length === 0)) {
      ctx.addIssue({ code: "custom", path: ["manifest_file"], message: "Fill in both the file and the text to look for, or neither" });
    }
  });

export type RoleValues = z.infer<typeof roleSchema>;

export const EMPTY_ROLE: RoleValues = {
  name: "", role_title: "", languages: [], keywords: [], locations: [], exclude_locations: [], preferred_locations: [],
  min_years: "2", max_years: "6", min_public_repos: "3", active_within_months: "12", share_percent: "30", min_keyword_repos: "1",
  manifest_file: "", manifest_contains: [], budget_min: "", budget_max: "", budget_stretch: "",
};

/** The form's text values, converted into what the API expects. */
export function toPayload(v: RoleValues): RoleDefinition {
  const n = (s: string) => (s.trim() === "" ? null : Number(s));
  return {
    name: v.name.trim(), role_title: v.role_title.trim() || null, languages: v.languages, keywords: v.keywords, locations: v.locations,
    exclude_locations: v.exclude_locations, preferred_locations: v.preferred_locations, min_years: Number(v.min_years), max_years: Number(v.max_years),
    min_public_repos: Number(v.min_public_repos), active_within_months: Number(v.active_within_months),
    min_language_share: Number(v.share_percent) / 100, min_keyword_repos: Number(v.min_keyword_repos),
    manifest_file: v.manifest_file.trim() || null, manifest_contains: v.manifest_contains,
    budget: v.budget_max.trim() === "" ? null : { min: n(v.budget_min), max: Number(v.budget_max), stretch_max: n(v.budget_stretch) },
  };
}

/** A saved role, as form values. */
export function fromDefinition(r: RoleDefinitionOut): RoleValues {
  const t = (x: number | null | undefined) => (x == null ? "" : String(x));
  return {
    name: r.name, role_title: r.role_title ?? "", languages: r.languages, keywords: r.keywords, locations: r.locations ?? [],
    exclude_locations: r.exclude_locations ?? [], preferred_locations: r.preferred_locations ?? [], min_years: t(r.min_years), max_years: t(r.max_years),
    min_public_repos: t(r.min_public_repos), active_within_months: t(r.active_within_months),
    share_percent: String(Math.round((r.min_language_share ?? 0) * 100)), min_keyword_repos: t(r.min_keyword_repos),
    manifest_file: r.manifest_file ?? "", manifest_contains: r.manifest_contains ?? [],
    budget_min: t(r.budget?.min), budget_max: t(r.budget?.max), budget_stretch: t(r.budget?.stretch_max),
  };
}
