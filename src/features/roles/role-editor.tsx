"use client";

import { useForm, useStore } from "@tanstack/react-form";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { TagInput } from "@/components/tag-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { RunDialog } from "@/features/jobs/run-dialog";

import { describeRole, runTimeHint } from "./describe";
import { useRoleDefinition, useSaveRole } from "./queries";
import { EMPTY_ROLE, fromDefinition, roleSchema, toPayload, type RoleValues } from "./schema";

/** `name` is null for a new role, otherwise the role being edited. `copyOf` pre-fills a new role from another. */
export function RoleEditor({ name, copyOf }: { name: string | null; copyOf?: string | null }) {
  const source = useRoleDefinition(name ?? copyOf ?? null);
  if ((name || copyOf) && source.isLoading) return <Skeleton className="mx-auto h-96 max-w-5xl" />;
  if ((name || copyOf) && (source.isError || !source.data)) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="font-medium">This role does not exist</p>
        <Link href="/hiring/roles" className={buttonVariants({ className: "mt-4 h-10" })}>Back to roles</Link>
      </div>
    );
  }
  const initial = source.data ? { ...fromDefinition(source.data), ...(name ? {} : { name: `${source.data.name}-copy`.slice(0, 50) }) } : EMPTY_ROLE;
  return <Form name={name} initial={initial} />;
}

function Form({ name, initial }: { name: string | null; initial: RoleValues }) {
  const router = useRouter();
  const save = useSaveRole(name);
  const runAfter = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [runFor, setRunFor] = useState<string | null>(null);

  const form = useForm({
    defaultValues: initial,
    validators: { onChange: roleSchema, onSubmit: roleSchema },
    onSubmit: async ({ value }) => {
      setProblem(null);
      try {
        const saved = await save.mutateAsync(toPayload(value));
        toast.success(name ? "Role saved" : "Role created");
        if (runAfter.current) setRunFor(saved.name);
        else router.push("/hiring/roles");
      } catch (e) {
        setProblem((e as Error).message);
      }
    },
  });
  const values = useStore(form.store, (s) => s.values);
  const err = (errors: unknown[]) => errors.map((e) => (typeof e === "string" ? e : (e as { message?: string })?.message)).find(Boolean);

  const box = (label: string, hint: string | null, id: string, children: React.ReactNode, error: string | undefined) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      <p role={error ? "alert" : undefined} className="min-h-5 text-sm text-destructive">{error}</p>
    </div>
  );

  const text = (field: "name" | "role_title" | "manifest_file", label: string, hint: string | null, placeholder?: string, disabled = false) => (
    <form.Field name={field}>
      {(f) => box(label, hint, field,
        <Input id={field} className="h-11" placeholder={placeholder} disabled={disabled} value={f.state.value} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} aria-describedby={`${field}-hint`} aria-invalid={f.state.meta.isTouched && f.state.meta.errors.length > 0} />,
        f.state.meta.isTouched ? err(f.state.meta.errors) : undefined)}
    </form.Field>
  );

  const tags = (field: "languages" | "keywords" | "locations" | "exclude_locations" | "preferred_locations" | "manifest_contains", label: string, hint: string, placeholder: string, max: number) => (
    <form.Field name={field}>
      {(f) => box(label, hint, field,
        <TagInput id={field} value={f.state.value} onChange={f.handleChange} onBlur={f.handleBlur} placeholder={placeholder} max={max} describedBy={`${field}-hint`} invalid={f.state.meta.isTouched && f.state.meta.errors.length > 0} />,
        f.state.meta.isTouched ? err(f.state.meta.errors) : undefined)}
    </form.Field>
  );

  const num = (field: "min_years" | "max_years" | "min_public_repos" | "active_within_months" | "share_percent" | "min_keyword_repos" | "budget_min" | "budget_max" | "budget_stretch", label: string, hint: string | null, unit?: string) => (
    <form.Field name={field}>
      {(f) => box(label, hint, field,
        <div className="flex items-center gap-2">
          <Input id={field} inputMode="decimal" autoComplete="off" className="h-11 w-28" value={f.state.value} onBlur={f.handleBlur} onChange={(e) => f.handleChange(e.target.value)} aria-describedby={`${field}-hint`} aria-invalid={f.state.meta.isTouched && f.state.meta.errors.length > 0} />
          {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
        </div>,
        f.state.meta.isTouched ? err(f.state.meta.errors) : undefined)}
    </form.Field>
  );

  const section = (title: string, intro: string, children: React.ReactNode) => (
    <section className="rounded-lg border p-4">
      <h2 className="font-medium">{title}</h2>
      <p className="mb-4 text-sm text-muted-foreground">{intro}</p>
      <div className="flex flex-col gap-1">{children}</div>
    </section>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/hiring/roles" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Roles</Link>
      <h1 className="text-xl font-semibold">{name ? `Edit ${name}` : "New role"}</h1>
      <p className="text-sm text-muted-foreground">Describe who you are looking for. Nothing is searched until you start a run.</p>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="flex flex-col gap-4">
          {section("The role", "A short name for the role, and the title used in emails.", <>
            {text("name", "Name", name ? "The name cannot be changed once the role exists." : "Lowercase letters, digits and hyphens, for example laravel-dev-pune.", "e.g. laravel-dev-pune", Boolean(name))}
            {text("role_title", "Title for emails (optional)", "Fills {role_title} in your email templates.", "e.g. PHP Laravel Developer")}
          </>)}

          {section("Skills", "What they should write, and words that show it.", <>
            {tags("languages", "Main languages", "As GitHub spells them, like PHP, JavaScript, Python. Press Enter to add each one.", "e.g. PHP", 5)}
            {tags("keywords", "Words that show the framework or tool", "Looked for in repo names, descriptions and topics, like laravel or react.", "e.g. laravel", 15)}
          </>)}

          {section("Where", "People whose GitHub profile location mentions one of these places.", <>
            {tags("locations", "Places to look in", "Cities, regions or countries, such as Pune, Bengaluru or India.", "e.g. Pune", 30)}
            {tags("preferred_locations", "Show these places first (optional)", "People here are listed above everyone else, best score first. It never leaves anyone out.", "e.g. Bengaluru", 10)}
            {tags("exclude_locations", "Places to leave out (optional)", "City names repeat across countries, so name the ones to skip, like Pakistan.", "e.g. Pakistan", 30)}
          </>)}

          {section("How much experience and activity", "Used to score people. GitHub has no experience field, so years are estimated from the first public repo.", <div className="grid gap-x-6 sm:grid-cols-2">
            {num("min_years", "Least years of experience", null, "years")}
            {num("max_years", "Most years of experience", null, "years")}
            {num("active_within_months", "Active within", "Recent public activity.", "months")}
            {num("min_public_repos", "Least public repos", null)}
          </div>)}

          {section("What counts as a match", "People who fail these are left out completely, however well they score.", <div className="grid gap-x-6 sm:grid-cols-2">
            {num("share_percent", "Main language share", "Share of their own repos in the main language.", "% of repos")}
            {num("min_keyword_repos", "Repos showing the keywords", "How many of their repos must mention one of the words above.", "repos")}
          </div>)}

          {section("Look inside repos (optional)", "When a repo's name does not say it uses the framework, check a file for it.", <>
            {text("manifest_file", "File to open", "For PHP projects this is usually composer.json.", "e.g. composer.json")}
            {tags("manifest_contains", "Text to find in it", "For Laravel, laravel/framework.", "e.g. laravel/framework", 5)}
          </>)}

          {section("Budget (optional)", "What you can pay, in lakh per year. It judges answers on the salary form and is never shown to candidates.", <div className="grid gap-x-6 sm:grid-cols-3">
            {num("budget_max", "The most you can pay", "Within budget at or below this.", "lakh")}
            {num("budget_stretch", "Stretch limit", "A bit above, still worth discussing.", "lakh")}
            {num("budget_min", "Lowest amount", "For your own reference.", "lakh")}
          </div>)}

          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          <div className="flex flex-wrap gap-2">
            <form.Subscribe selector={(s) => s.isSubmitting}>
              {(busy) => (
                <>
                  <Button type="submit" className="h-11" disabled={busy} onClick={() => { runAfter.current = false; }}>{busy ? "Saving…" : "Save role"}</Button>
                  <Button type="submit" variant="outline" className="h-11" disabled={busy} onClick={() => { runAfter.current = true; }}>Save and find people</Button>
                </>
              )}
            </form.Subscribe>
            <Link href="/hiring/roles" className={buttonVariants({ variant: "ghost", className: "h-11" })}>Cancel</Link>
          </div>
        </form>

        <aside aria-label="What this role means" className="lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-lg border bg-muted/40 p-4">
            <h2 className="text-sm font-semibold">What this will do</h2>
            <ul className="mt-2 flex flex-col gap-2 text-sm">
              {describeRole(values).map((line) => <li key={line}>{line}</li>)}
            </ul>
            <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">{runTimeHint(values, 2)}</p>
          </div>
        </aside>
      </div>
      {runFor && <RunDialog role={runFor} hint={runTimeHint(values, 2)} onClose={() => { setRunFor(null); router.push("/hiring/roles"); }} />}
    </div>
  );
}
