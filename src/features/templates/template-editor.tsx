"use client";

import { useForm, useStore } from "@tanstack/react-form";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useOutreachStore } from "@/features/candidates/outreach-store";
import { useRoles } from "@/features/candidates/queries";
import { cn } from "@/lib/utils";

import { usePlaceholders, usePreview, usePreviewCandidates, useSaveTemplate, useTemplates } from "./queries";
import { templateSchema, type TemplateValues } from "./schema";

const EMPTY: TemplateValues = { name: "", subject: "", body: "", role: "" };

/** Wait for typing to pause before asking the server for a preview. */
function useDebounced<T>(value: T, ms = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function TemplateEditor({ id }: { id: string | null }) {
  const { data: all } = useTemplates(null);
  if (id && !all) return <Skeleton className="mx-auto h-96 max-w-5xl" />;
  const existing = id ? all?.find((t) => t.id === id) : undefined;
  if (id && !existing) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="font-medium">This template no longer exists</p>
        <Link href="/hiring/templates" className={buttonVariants({ className: "mt-4 h-10" })}>Back to templates</Link>
      </div>
    );
  }
  const initial: TemplateValues = existing ? { name: existing.name, subject: existing.subject, body: existing.body, role: existing.role ?? "" } : EMPTY;
  return <EditorForm id={id} initial={initial} />;
}

function EditorForm({ id, initial }: { id: string | null; initial: TemplateValues }) {
  const router = useRouter();
  const save = useSaveTemplate(id);
  const { data: roles } = useRoles();
  const { data: placeholders } = usePlaceholders();
  const sender = useOutreachStore((s) => s.sender);
  const [serverError, setServerError] = useState<string | null>(null);
  const [lastField, setLastField] = useState<"subject" | "body">("body");
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const form = useForm({
    defaultValues: initial,
    validators: { onChange: templateSchema, onSubmit: templateSchema },
    onSubmit: async ({ value }) => {
      setServerError(null);
      try {
        await save.mutateAsync({ name: value.name, subject: value.subject, body: value.body, role: value.role || null });
        toast.success(id ? "Template saved" : "Template created");
        router.push("/hiring/templates");
      } catch (e) {
        setServerError((e as Error).message); // e.g. an unknown placeholder, which only the server knows about
      }
    },
  });

  const values = useStore(form.store, (s) => s.values);
  const [candidate, setCandidate] = useState("");
  const { data: candidates } = usePreviewCandidates(values.role || roles?.[0]?.name || "");
  const debounced = useDebounced(values);
  const preview = usePreview({ subject: debounced.subject, body: debounced.body, role: values.role || roles?.[0]?.name || "", login: candidate, sender: sender.trim() });

  /** Put a placeholder at the cursor of the field that was last used (the body by default). */
  const insert = (name: string) => {
    const token = `{${name}}`;
    const field = lastField;
    const el = field === "subject" ? subjectRef.current : bodyRef.current;
    const current = form.getFieldValue(field);
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    form.setFieldValue(field, current.slice(0, start) + token + current.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const roleItems = [{ value: "all", label: "Every role" }, ...(roles ?? []).map((r) => ({ value: r.name, label: r.name }))];
  const candidateItems = [{ value: "sample", label: "Sample candidate" }, ...(candidates ?? []).map((c) => ({ value: c.login, label: c.name || c.login }))];
  const errorText = (errors: unknown[]) => errors.map((e) => (typeof e === "string" ? e : (e as { message?: string })?.message)).filter(Boolean)[0];

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/hiring/templates" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Templates</Link>
      <h1 className="text-xl font-semibold">{id ? "Edit template" : "New template"}</h1>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }}
          noValidate
          className="flex flex-col gap-4"
        >
          <form.Field name="name">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" className="h-10" placeholder="e.g. Laravel developer, Bangalore" value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0} />
                <FieldError text={field.state.meta.isTouched ? errorText(field.state.meta.errors) : undefined} />
              </div>
            )}
          </form.Field>

          <form.Field name="role">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label>Use for</Label>
                <Select value={field.state.value || "all"} items={roleItems} onValueChange={(v) => field.handleChange(v && v !== "all" ? v : "")}>
                  <SelectTrigger aria-label="Use for" className="h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{roleItems.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </form.Field>

          <form.Field name="subject">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="subject">Subject</Label>
                <Input id="subject" ref={subjectRef} className="h-10" value={field.state.value} onFocus={() => setLastField("subject")} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0} />
                <FieldError text={field.state.meta.isTouched ? errorText(field.state.meta.errors) : undefined} />
              </div>
            )}
          </form.Field>

          <form.Field name="body">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="body">Message</Label>
                <Textarea id="body" ref={bodyRef} rows={12} value={field.state.value} onFocus={() => setLastField("body")} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0} />
                <FieldError text={field.state.meta.isTouched ? errorText(field.state.meta.errors) : undefined} />
              </div>
            )}
          </form.Field>

          <div>
            <p className="mb-1.5 text-xs text-muted-foreground">Insert into the {lastField === "subject" ? "subject" : "message"}:</p>
            <div className="flex flex-wrap gap-1.5">
              {(placeholders ?? []).map((p) => (
                <Button key={p.name} type="button" variant="outline" size="sm" className="h-8 font-mono text-xs" title={p.description} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(p.name)}>
                  {`{${p.name}}`}
                </Button>
              ))}
            </div>
          </div>

          {serverError && <p role="alert" className="text-sm text-destructive">{serverError}</p>}
          <div className="flex gap-2">
            <form.Subscribe selector={(s) => s.isSubmitting}>
              {(submitting) => <Button type="submit" className="h-10" disabled={submitting}>{submitting ? "Saving…" : "Save template"}</Button>}
            </form.Subscribe>
            <Link href="/hiring/templates" className={buttonVariants({ variant: "outline", className: "h-10" })}>Cancel</Link>
          </div>
        </form>

        <aside aria-label="Preview" className="lg:sticky lg:top-4 lg:self-start">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Preview</h2>
            <Select value={candidate || "sample"} items={candidateItems} onValueChange={(v) => setCandidate(v && v !== "sample" ? v : "")}>
              <SelectTrigger aria-label="Preview as" className="h-9 w-48"><SelectValue /></SelectTrigger>
              <SelectContent>{candidateItems.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className={cn("rounded-lg border bg-muted/40 p-4 text-sm", preview.isFetching && "opacity-60")}>
            {preview.data ? (
              <>
                <div className="text-xs text-muted-foreground">Subject</div>
                <div className="font-medium">{preview.data.subject || <span className="text-muted-foreground">(empty)</span>}</div>
                <pre className="mt-3 whitespace-pre-wrap font-sans">{preview.data.body || <span className="text-muted-foreground">Your message will appear here.</span>}</pre>
              </>
            ) : (
              <Skeleton className="h-32 w-full" />
            )}
          </div>
          {preview.data && preview.data.unknown.length > 0 && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              Not a known placeholder: {preview.data.unknown.map((u) => `{${u}}`).join(", ")}. It would be sent as typed, so the template cannot be saved.
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">{preview.data?.sample === false ? "Filled in with this candidate's real details." : "Filled in with sample details. Pick a candidate to check real ones."}</p>
        </aside>
      </div>
    </div>
  );
}

// Always takes up one line, so an error appearing never pushes the controls below it down
// (which would make a click on them miss).
function FieldError({ text }: { text: string | undefined }) {
  return <p role={text ? "alert" : undefined} className="min-h-5 text-sm text-destructive">{text}</p>;
}
