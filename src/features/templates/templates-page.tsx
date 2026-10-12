"use client";

import { format } from "date-fns";
import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useRoles } from "@/features/candidates/queries";
import type { TemplateOut } from "@/lib/api/types";

import { useDeleteTemplate, useSetRoleDefault, useTemplates } from "./queries";

export function TemplatesPage() {
  const { data: templates, isError, refetch } = useTemplates(null);
  const { data: roles } = useRoles();
  const setDefault = useSetRoleDefault();
  const remove = useDeleteTemplate();
  const [toDelete, setToDelete] = useState<TemplateOut | null>(null);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Email templates</h1>
          <p className="text-sm text-muted-foreground">Write a message once and use it for every candidate. Placeholders like {"{first_name}"} are filled in for each person.</p>
        </div>
        <Link href="/hiring/templates/new" className={buttonVariants({ className: "h-10 w-fit shrink-0" })}><Plus /> New template</Link>
      </div>

      {roles && roles.length > 0 && templates && (
        <section aria-labelledby="defaults" className="rounded-lg border p-4">
          <h2 id="defaults" className="text-sm font-semibold">Default template for each role</h2>
          <p className="mb-3 text-xs text-muted-foreground">Used when you open a candidate&apos;s email without choosing a template.</p>
          <div className="flex flex-col gap-3">
            {roles.map((r) => {
              const options = [{ value: "none", label: "None (use the role's built-in text)" }, ...templates.filter((t) => !t.role || t.role === r.name).map((t) => ({ value: t.id, label: t.name }))];
              return (
                <div key={r.name} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <span className="min-w-40 text-sm font-medium">{r.name}</span>
                  <Select value={r.default_template_id ?? "none"} items={options} onValueChange={(v) => setDefault.mutate({ role: r.name, templateId: v && v !== "none" ? v : null })}>
                    <SelectTrigger aria-label={`Default template for ${r.name}`} className="h-10 w-full sm:max-w-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {isError ? (
        <div className="rounded-lg border py-10 text-center"><p className="font-medium">Could not load templates</p><Button className="mt-3 h-10" onClick={() => refetch()}>Try again</Button></div>
      ) : !templates ? (
        <div className="flex flex-col gap-3" aria-busy="true">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : templates.length === 0 ? (
        <div className="rounded-lg border border-dashed py-14 text-center">
          <p className="font-medium">No templates yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create one, then pick it when you write to a candidate.</p>
          <Link href="/hiring/templates/new" className={buttonVariants({ className: "mt-4 h-10" })}><Plus /> New template</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {templates.map((t) => (
            <li key={t.id} className="rounded-lg border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-medium">{t.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary">{t.role ?? "Every role"}</Badge>
                    <span>Version {t.version}</span>
                    <span>Updated {format(new Date(t.updated_at), "d MMM yyyy")}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link href={`/hiring/templates/${t.id}`} aria-label={`Edit ${t.name}`} className={buttonVariants({ variant: "outline", size: "icon", className: "size-10" })}><Pencil /></Link>
                  <Button variant="outline" size="icon" className="size-10" aria-label={`Delete ${t.name}`} onClick={() => setToDelete(t)}><Trash2 /></Button>
                </div>
              </div>
              <p className="mt-3 truncate text-sm"><span className="text-muted-foreground">Subject: </span>{t.subject}</p>
              <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">{t.body}</p>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this template?</DialogTitle>
            <DialogDescription>
              &quot;{toDelete?.name}&quot; will no longer be offered when writing to candidates. Roles that used it as their default go back to their built-in text.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-10" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="destructive" className="h-10" disabled={remove.isPending} onClick={() => toDelete && remove.mutate(toDelete.id, { onSettled: () => setToDelete(null) })}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
