"use client";

import { ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CandidateListItem } from "@/lib/api/types";
import { cn } from "@/lib/utils";

import { STATUS_OPTIONS } from "./constants";

export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  const tone = score >= 80 ? "bg-emerald-600 text-white" : score >= 60 ? "bg-amber-500 text-black" : "bg-muted text-foreground";
  return (
    <Badge className={cn("min-w-12 justify-center font-semibold tabular-nums", tone, className)} aria-label={`Score ${score.toFixed(1)} out of 100`}>
      {score.toFixed(1)}
    </Badge>
  );
}

export function StatusSelect({
  value, onChange, label, className,
}: { value: string; onChange: (status: string) => void; label: string; className?: string }) {
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)} items={STATUS_OPTIONS}>
      <SelectTrigger size="sm" aria-label={label} className={cn("w-full min-w-28", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ext(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

/** LinkedIn, portfolio, resume and GitHub, as small links that open in a new tab. */
export function LinkChips({ c, className }: { c: Pick<CandidateListItem, "linkedin_url" | "portfolio_url" | "resume_url" | "github_url">; className?: string }) {
  const links = [
    c.linkedin_url && ["LinkedIn", c.linkedin_url],
    c.portfolio_url && ["Portfolio", c.portfolio_url],
    c.resume_url && ["Resume", c.resume_url],
    ["GitHub", c.github_url],
  ].filter(Boolean) as [string, string][];
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {links.map(([label, url]) => (
        <a
          key={label}
          href={ext(url)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium text-primary hover:bg-accent"
        >
          {label}
          <ExternalLink className="size-3" aria-hidden />
        </a>
      ))}
    </div>
  );
}

export function ContactLines({ email, phone }: { email?: string | null; phone?: string | null }) {
  if (!email && !phone) return <span className="text-xs text-muted-foreground">No email or phone</span>;
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-xs">
      {email && (
        <a href={`mailto:${email}`} onClick={(e) => e.stopPropagation()} className="truncate text-primary hover:underline" title={email}>
          {email}
        </a>
      )}
      {phone && <span className="tabular-nums text-muted-foreground">{phone}</span>}
    </div>
  );
}
