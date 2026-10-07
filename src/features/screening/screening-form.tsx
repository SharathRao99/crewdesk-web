"use client";

import { useForm } from "@tanstack/react-form";
import { CheckCircle2, Clock, Link2Off } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/browser";

import { NOTICE_OPTIONS, RETENTION_DAYS, answersSchema, type AnswersValues } from "./schema";

type Outcome = "form" | "done" | "answered" | "expired" | "invalid";
type Props = { token: string; firstName: string; roleTitle: string; companyName: string };

export function ScreeningForm({ token, firstName, roleTitle, companyName }: Props) {
  const [outcome, setOutcome] = useState<Outcome>("form");
  const [problem, setProblem] = useState<string | null>(null);

  const form = useForm({
    defaultValues: { current_ctc: "", expected_ctc: "", notice: "", comment: "", consent: false, website: "" } as AnswersValues,
    // Validate as they type (so a second Send re-checks everything) but only show errors on fields they have reached.
    validators: { onChange: answersSchema, onSubmit: answersSchema },
    onSubmit: async ({ value }) => {
      setProblem(null);
      let status = 0;
      try {
        const { response } = await api.POST("/public/screening/{token}", {
          params: { path: { token } },
          body: {
            current_ctc: Number(value.current_ctc), expected_ctc: Number(value.expected_ctc), notice_days: Number(value.notice),
            comment: value.comment.trim() || null, consent: true, website: value.website,
          },
        });
        status = response.status;
      } catch {
        status = 0;
      }
      if (status === 201) return setOutcome("done");
      if (status === 409) return setOutcome("answered");
      if (status === 410) return setOutcome("expired");
      if (status === 404) return setOutcome("invalid");
      setProblem(status === 429 ? "Too many attempts. Please wait a few minutes and try again." : "We could not send your answers. Please check your connection and try again.");
    },
  });

  const err = (errors: unknown[]) => errors.map((e) => (typeof e === "string" ? e : (e as { message?: string })?.message)).find(Boolean);

  const moneyField = (name: "current_ctc" | "expected_ctc", label: string, hint: string) => (
    <form.Field name={name}>
      {(field) => (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={name}>{label}</Label>
          <div className="flex items-center gap-2">
            <Input id={name} inputMode="decimal" autoComplete="off" className="h-12 text-base" placeholder="e.g. 12.5" value={field.state.value} onBlur={field.handleBlur} onChange={(e) => field.handleChange(e.target.value)} aria-describedby={`${name}-hint`} aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0} />
            <span className="shrink-0 text-sm text-muted-foreground">lakh / year</span>
          </div>
          <p id={`${name}-hint`} className="text-xs text-muted-foreground">{hint}</p>
          <FieldError text={field.state.meta.isTouched ? err(field.state.meta.errors) : undefined} />
        </div>
      )}
    </form.Field>
  );

  if (outcome === "done") {
    return <Message icon={<CheckCircle2 className="size-10 text-emerald-600" />} title={`Thank you, ${firstName}`} text={`${companyName} has your answers and will be in touch about the ${roleTitle} role. You can close this page.`} />;
  }
  if (outcome === "answered") return <Message icon={<CheckCircle2 className="size-10 text-emerald-600" />} title="We already have your answers" text="Thank you. There is nothing more to do here." />;
  if (outcome === "expired") return <Message icon={<Clock className="size-10 text-muted-foreground" />} title="This link has expired" text={`Please ask ${companyName} to send you a new one.`} />;
  if (outcome === "invalid") return <Message icon={<Link2Off className="size-10 text-muted-foreground" />} title="This link is not valid" text={`Please check you opened the whole link from your email, or ask ${companyName} to send it again.`} />;

  return (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); form.handleSubmit(); }} noValidate className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold leading-tight">Hi {firstName}</h1>
        <p className="mt-2 text-muted-foreground">
          Thank you for your interest in the <strong className="text-foreground">{roleTitle}</strong> role at {companyName}. Three quick questions help us see whether the role is a good fit. It takes about a minute.
        </p>
      </div>

      {moneyField("current_ctc", "Current annual salary", "Total per year, in lakh. For example 12 or 12.5.")}
      {moneyField("expected_ctc", "Expected annual salary", "What you are looking for, per year, in lakh.")}

      <form.Field name="notice">
        {(field) => (
          <div className="flex flex-col gap-1.5">
            <Label>Notice period</Label>
            <Select value={field.state.value} items={NOTICE_OPTIONS} onValueChange={(v) => { field.handleChange(v ?? ""); field.handleBlur(); }}>
              <SelectTrigger aria-label="Notice period" className="h-12 w-full text-base"><SelectValue placeholder="Choose one" /></SelectTrigger>
              <SelectContent>{NOTICE_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            <FieldError text={field.state.meta.isTouched ? err(field.state.meta.errors) : undefined} />
          </div>
        )}
      </form.Field>

      <form.Field name="comment">
        {(field) => (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="comment">Anything else we should know? <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="comment" rows={3} className="text-base" maxLength={500} value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} />
            <FieldError text={field.state.meta.isTouched ? err(field.state.meta.errors) : undefined} />
          </div>
        )}
      </form.Field>

      <section aria-labelledby="privacy" className="rounded-lg border bg-muted/40 p-4 text-sm">
        <h2 id="privacy" className="font-medium">How we use your answers</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>Only the recruiters at {companyName} can see them, to judge fit and budget for the {roleTitle} role.</li>
          <li>We keep them for up to {RETENTION_DAYS} days, then delete them automatically.</li>
          <li>To see or remove your answers sooner, reply to the email that brought you here.</li>
        </ul>
      </section>

      <form.Field name="consent">
        {(field) => (
          <div className="flex flex-col gap-1.5">
            <Label className="flex items-start gap-3 text-base font-normal leading-snug">
              <Checkbox checked={field.state.value} onCheckedChange={(v) => { field.handleChange(Boolean(v)); field.handleBlur(); }} className="mt-0.5 size-6" />
              <span>I agree that {companyName} may keep and use my answers as described above.</span>
            </Label>
            <FieldError text={field.state.meta.isTouched ? err(field.state.meta.errors) : undefined} />
          </div>
        )}
      </form.Field>

      {/* A trap for form-filling bots. People never see or reach it. */}
      <form.Field name="website">
        {(field) => (
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="website">Leave this empty</label>
            <input id="website" name="website" tabIndex={-1} autoComplete="off" value={field.state.value} onChange={(e) => field.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>

      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <form.Subscribe selector={(s) => s.isSubmitting}>
        {(submitting) => <Button type="submit" size="lg" className="h-12 text-base" disabled={submitting}>{submitting ? "Sending…" : "Send my answers"}</Button>}
      </form.Subscribe>
    </form>
  );
}

function FieldError({ text }: { text: string | undefined }) {
  return <p role={text ? "alert" : undefined} className="min-h-5 text-sm text-destructive">{text}</p>;
}

export function Message({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      {icon}
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="max-w-sm text-muted-foreground">{text}</p>
    </div>
  );
}
