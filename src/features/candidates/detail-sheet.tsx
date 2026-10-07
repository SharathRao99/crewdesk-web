"use client";

import { format } from "date-fns";
import { Check, ChevronDown, ChevronUp, Copy, Mail, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTemplates } from "@/features/templates/queries";
import type { CandidateDetail, DraftOut } from "@/lib/api/types";
import { composeUrl, copyPlain, copyRich } from "@/lib/mail";
import { cn } from "@/lib/utils";

import { useOutreachStore } from "./outreach-store";
import { useCandidate, useDeleteCandidate, useDraft, useEvents, useMe, useNewScreeningLink, useScreening, useUpdateCandidate } from "./queries";
import { ContactLines, LinkChips, ScoreBadge, StatusSelect, VerdictBadge } from "./ui-bits";

type Props = {
  target: { role: string; login: string } | null;
  onClose: () => void;
  onStep: (delta: 1 | -1) => void;
  canStep: { prev: boolean; next: boolean };
};

export function DetailSheet({ target, onClose, onStep, canStep }: Props) {
  const mobile = useIsMobile();
  const { data: c, isError, error } = useCandidate(target?.role, target?.login);
  return (
    <Sheet open={!!target} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side={mobile ? "bottom" : "right"}
        showCloseButton={false}
        className="data-[side=bottom]:h-[92svh] data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        <SheetHeader className="flex-row items-start gap-2 border-b pb-3">
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-lg">{c?.name || target?.login || "Candidate"}</SheetTitle>
            <SheetDescription className="truncate">
              {c ? `@${c.login}${c.company ? ` · ${c.company}` : ""}${c.location ? ` · ${c.location}` : ""}` : "Loading details"}
            </SheetDescription>
          </div>
          <Button variant="outline" size="icon" aria-label="Previous candidate" disabled={!canStep.prev} onClick={() => onStep(-1)} className="size-10"><ChevronUp /></Button>
          <Button variant="outline" size="icon" aria-label="Next candidate" disabled={!canStep.next} onClick={() => onStep(1)} className="size-10"><ChevronDown /></Button>
          <Button variant="outline" size="icon" aria-label="Close" onClick={onClose} className="size-10"><X /></Button>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-8">
          {isError && <p role="alert" className="py-6 text-sm text-destructive">{error.message}</p>}
          {!c && !isError && <DetailSkeleton />}
          {c && <DetailBody key={`${c.role}:${c.login}`} c={c} onDeleted={onClose} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4 py-4">
      <Skeleton className="h-10 w-40" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-4">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function DetailBody({ c, onDeleted }: { c: CandidateDetail; onDeleted: () => void }) {
  const update = useUpdateCandidate();
  const { data: me } = useMe();
  const { data: events } = useEvents(c.role, c.login);
  const [notes, setNotes] = useState(c.notes);

  return (
    <>
      <div className="flex items-center gap-3">
        <ScoreBadge score={c.score} className="h-9 min-w-16 text-lg" />
        <div className="flex-1">
          <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(c.score, 100)}%` }} /></div>
          <div className="mt-1 text-xs text-muted-foreground">Match score out of 100 for {c.role}</div>
        </div>
      </div>

      {c.why ? (
        <>
          <Section title="Must-haves">
            <ul className="flex flex-col gap-1.5">
              {c.why.gates.map((g) => (
                <li key={g.name} className="flex gap-2 text-sm">
                  <span className={cn("w-4 shrink-0 font-bold", g.ok ? "text-emerald-600" : "text-destructive")} aria-label={g.ok ? "Met" : "Not met"}>{g.ok ? "✓" : "✗"}</span>
                  <span><span>{g.name}</span><span className="block text-xs text-muted-foreground">{g.detail}</span></span>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Why this score">
            <ul className="flex flex-col divide-y">
              {c.why.rules.map((r) => (
                <li key={r.name} className="py-2">
                  <div className="flex justify-between gap-2 text-sm font-medium"><span>{r.name}</span><span className="tabular-nums">{r.points} / {r.max}</span></div>
                  <div className="my-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", r.level === "full" ? "bg-emerald-600" : r.level === "partial" ? "bg-amber-500" : "bg-destructive")} style={{ width: `${r.max ? Math.min((r.points / r.max) * 100, 100) : 0}%` }} />
                  </div>
                  <div className="text-xs text-muted-foreground">{r.detail}</div>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">Scores come from public GitHub activity only. Experience is estimated from the first public repo, so confirm it with the candidate.</p>
          </Section>
        </>
      ) : null}

      <Section title="Profile">
        {c.bio && <p className="mb-2 text-sm">{c.bio}</p>}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Estimated experience</dt><dd>{c.est_years != null ? `~${c.est_years} years` : "unknown"}</dd>
          <dt className="text-muted-foreground">Last public activity</dt><dd>{c.last_active ?? "unknown"}</dd>
          <dt className="text-muted-foreground">Public repos</dt><dd>{c.public_repos}</dd>
          <dt className="text-muted-foreground">Followers</dt><dd>{c.followers}</dd>
          <dt className="text-muted-foreground">Open to work</dt><dd>{c.hireable ? "Yes (set on GitHub)" : "Not stated"}</dd>
        </dl>
      </Section>

      <Section title="Links"><LinkChips c={c} /></Section>
      <Section title="Contact">
        <ContactLines email={c.emails[0]} phone={c.phones[0]} />
        {c.emails.slice(1).map((e) => <div key={e} className="text-xs text-muted-foreground">{e}</div>)}
        {c.phones.slice(1).map((p) => <div key={p} className="text-xs text-muted-foreground">{p}</div>)}
      </Section>

      {c.repos.length > 0 && (
        <Section title="Repos that match the role">
          <div className="flex flex-wrap gap-1.5">
            {c.repos.map((r) => (
              <a key={r} href={`https://github.com/${c.login}/${r}`} target="_blank" rel="noopener noreferrer" className="rounded-full border px-2.5 py-1 text-xs hover:bg-accent">{r}</a>
            ))}
          </div>
        </Section>
      )}

      <Outreach c={c} />

      <ScreeningSection c={c} />

      <Section title="Tracking">
        <StatusSelect value={c.status} label="Status" className="h-10 w-full" onChange={(status) => update.mutate({ role: c.role, login: c.login, status })} />
        <Label htmlFor="notes" className="mb-1 mt-3 block text-sm">Notes</Label>
        <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={3} placeholder="Anything the next person should know" />
        <div className="mt-2 flex items-center gap-2">
          <Button size="sm" className="h-9" disabled={notes === c.notes || update.isPending} onClick={() => update.mutate({ role: c.role, login: c.login, notes }, { onSuccess: () => toast.success("Note saved") })}>
            Save note
          </Button>
          {notes !== c.notes && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
        </div>
      </Section>

      <Section title="History">
        {!events?.length ? (
          <p className="text-sm text-muted-foreground">No changes yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {events.map((e, i) => (
              <li key={i} className="text-sm">
                <span className="font-medium">{e.type === "status" ? `Status: ${e.from_status} → ${e.to_status}` : "Note updated"}</span>
                {e.type === "note" && e.note && <span className="block whitespace-pre-wrap text-muted-foreground">{e.note}</span>}
                <span className="block text-xs text-muted-foreground">{e.by} · {format(new Date(e.at), "d MMM yyyy, HH:mm")}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {me?.role === "admin" && <DeleteCandidate c={c} onDeleted={onDeleted} />}
    </>
  );
}

function ScreeningSection({ c }: { c: CandidateDetail }) {
  const { data: s, isError } = useScreening(c.role, c.login);
  const issue = useNewScreeningLink();
  const [confirm, setConfirm] = useState(false);

  const copy = (url: string) => toast(copyPlain(url) ? "Link copied" : "Could not copy automatically. Select the link and copy it by hand.");
  const create = () => issue.mutate({ role: c.role, login: c.login }, { onSuccess: () => setConfirm(false) });

  return (
    <Section title="Salary and notice period">
      {isError && <p role="alert" className="text-sm text-destructive">Could not load the form status.</p>}
      {!s && !isError && <Skeleton className="h-16 w-full" />}
      {s?.state === "answered" && s.answers && (
        <div className="rounded-lg border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <VerdictBadge verdict={s.verdict} />
            {!s.budget && <span className="text-xs text-muted-foreground">No budget is set for this role yet, so there is no verdict. Set one on the Roles page.</span>}
          </div>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Expects</dt><dd className="font-medium tabular-nums">{s.answers.expected_ctc} lakh a year</dd>
            <dt className="text-muted-foreground">Earns now</dt><dd className="tabular-nums">{s.answers.current_ctc} lakh a year</dd>
            <dt className="text-muted-foreground">Notice period</dt><dd>{s.answers.notice_days === 0 ? "Immediately available" : `${s.answers.notice_days} days`}</dd>
            {s.budget && (<><dt className="text-muted-foreground">Your budget</dt><dd className="tabular-nums">up to {s.budget.max} lakh{s.budget.stretch_max ? `, stretch ${s.budget.stretch_max}` : ""}</dd></>)}
          </dl>
          {s.answers.comment && <p className="mt-3 whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-sm">{s.answers.comment}</p>}
          <p className="mt-2 text-xs text-muted-foreground">Answered {format(new Date(s.answers.submitted_at), "d MMM yyyy, HH:mm")}. Kept for 180 days.</p>
        </div>
      )}
      {s?.state === "pending" && s.link_url && (
        <div className="rounded-lg border p-3">
          <p className="text-sm">Waiting for their answers. The link works once{s.expires_at ? ` and expires on ${format(new Date(s.expires_at), "d MMM yyyy")}` : ""}.</p>
          <div className="mt-2 flex gap-2">
            <Input readOnly value={s.link_url} aria-label="Form link" className="h-10 min-w-0 flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button className="h-10" variant="outline" onClick={() => copy(s.link_url!)}><Copy /> Copy</Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Add <code>{"{form_link}"}</code> to an email template and this link goes in automatically.</p>
          <Button variant="ghost" size="sm" className="mt-1 h-9 px-0" onClick={() => setConfirm(true)}>Replace with a new link</Button>
        </div>
      )}
      {(s?.state === "none" || s?.state === "expired") && (
        <div className="rounded-lg border border-dashed p-3">
          <p className="text-sm text-muted-foreground">{s.state === "expired" ? "The last link expired." : "No form link yet."} Make a private link that asks for current and expected salary and notice period.</p>
          <Button className="mt-2 h-10" disabled={issue.isPending} onClick={create}>Create link</Button>
        </div>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace the link?</DialogTitle>
            <DialogDescription>The current link stops working. Use this if it was sent to the wrong place or you need a fresh 14 days.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-10" onClick={() => setConfirm(false)}>Keep it</Button>
            <Button className="h-10" disabled={issue.isPending} onClick={create}>Replace</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function DeleteCandidate({ c, onDeleted }: { c: CandidateDetail; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const remove = useDeleteCandidate();
  return (
    <Section title="Remove this person">
      <p className="text-sm text-muted-foreground">If they ask to be removed, or you no longer need their details, delete everything held about them: profile, notes, history, form link and answers. This cannot be undone.</p>
      <Button variant="outline" className="mt-2 h-10 text-destructive" onClick={() => setOpen(true)}>Delete candidate</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {c.name || c.login} permanently?</DialogTitle>
            <DialogDescription>Their profile, notes, history, form link and any answers are removed from your company for good.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="h-10" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" className="h-10" disabled={remove.isPending} onClick={() => remove.mutate({ role: c.role, login: c.login }, { onSuccess: () => { setOpen(false); onDeleted(); } })}>Delete permanently</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function Outreach({ c }: { c: CandidateDetail }) {
  const mobile = useIsMobile();
  const sender = useOutreachStore((s) => s.sender);
  const setSender = useOutreachStore((s) => s.setSender);
  const templateId = useOutreachStore((s) => s.templateByRole[c.role] ?? "");
  const setTemplate = useOutreachStore((s) => s.setTemplate);
  const { data: templates } = useTemplates(c.role);
  const { data: draft, isFetching, isError, error } = useDraft(c.role, c.login, templateId, sender.trim());
  const update = useUpdateCandidate();

  const options = [{ value: "", label: "Role default" }, ...(templates ?? []).map((t) => ({ value: t.id, label: t.name }))];
  // A template that was deleted should fall back to the default instead of showing a blank.
  const selected = options.some((o) => o.value === templateId) ? templateId : "";

  const markContacted = () => {
    if (c.status === "new") {
      update.mutate({ role: c.role, login: c.login, status: "contacted" });
      toast.success("Marked as contacted");
    }
  };

  const compose = (kind: "gmail" | "outlook", d: DraftOut & { to: string }) => {
    const ok = copyRich(d.body);
    toast(ok ? "Email body copied with clickable links. Press Cmd/Ctrl+V in the email body." : "Could not copy automatically. Select the draft text and copy it by hand.");
    window.open(composeUrl(kind, d.to, d.subject), "_blank", "noopener");
    markContacted();
  };

  const ready = !!draft?.to && !!draft.mailto_link;
  const d = draft as (DraftOut & { to: string }) | undefined;

  return (
    <Section title="Email">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1 block text-sm">Template</Label>
          <Select value={selected} onValueChange={(v) => setTemplate(c.role, v ?? "")} items={options}>
            <SelectTrigger aria-label="Email template" className="h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{options.map((o) => <SelectItem key={o.value || "default"} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="sender" className="mb-1 block text-sm">Your name (for {"{sender}"})</Label>
          <Input id="sender" value={sender} onChange={(e) => setSender(e.target.value)} placeholder="e.g. Priya from HR" className="h-10" />
        </div>
      </div>

      {isError && <p role="alert" className="mt-3 text-sm text-destructive">{error.message}</p>}
      {draft && (
        <div className={cn("mt-3 rounded-lg border bg-muted/40 p-3 text-sm", isFetching && "opacity-60")}>
          <div className="text-xs text-muted-foreground">To: {draft.to ?? "no email address"}</div>
          <div className="mt-1 font-medium">{draft.subject}</div>
          <pre className="mt-2 whitespace-pre-wrap font-sans">{draft.body}</pre>
        </div>
      )}

      {draft && !draft.to ? (
        <p className="mt-3 text-sm text-muted-foreground">No email address found. Use the LinkedIn or portfolio link instead.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {mobile && ready && (
            <a href={d!.mailto_link!} onClick={markContacted} className={buttonVariants({ className: "h-10" })}><Mail /> Mail app</a>
          )}
          <Button className="h-10" variant={mobile ? "outline" : "default"} disabled={!ready} onClick={() => d && compose("gmail", d)}>Gmail</Button>
          <Button className="h-10" variant="outline" disabled={!ready} onClick={() => d && compose("outlook", d)}>Outlook</Button>
          {!mobile && ready && (
            <a href={d!.mailto_link!} onClick={markContacted} className={buttonVariants({ variant: "outline", className: "h-10" })}><Mail /> Mail app</a>
          )}
          <Button className="h-10" variant="outline" disabled={!ready} onClick={() => { if (d) { toast(copyRich(d.body) ? "Body copied with clickable links" : "Could not copy automatically"); markContacted(); } }}>
            <Copy /> Copy body
          </Button>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground"><Check className="mr-1 inline size-3" />Gmail and Outlook copy the formatted email first (links stay clickable); paste it into the body. Nothing is sent for you.</p>
    </Section>
  );
}
