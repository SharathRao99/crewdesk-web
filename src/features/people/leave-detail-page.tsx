"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { LeaveOut } from "@/lib/api/types";

import { EmployeePicker } from "./employee-picker";
import { Field, ServerError } from "./fields";
import { dateSpan } from "./leave-page";
import { daysText, leaveEditSchema } from "./leave-schema";
import { useCancelLeave, useLeave, useUpdateLeave } from "./leave-queries";
import { EmployeeFormSkeleton } from "./skeletons";

export function LeaveDetailPage({ id }: { id: string }) {
  const { data, isError, error, refetch } = useLeave(id);
  if (isError && !data) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-lg font-semibold">Could not open this leave</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button className="h-10" onClick={() => refetch()}>Try again</Button>
          <Link href="/people/leave" className={buttonVariants({ variant: "outline", className: "h-10" })}>All leave</Link>
        </div>
      </div>
    );
  }
  if (!data) return <EmployeeFormSkeleton />;
  return <Detail key={`${data.status}-${data.reason}-${data.note}-${data.approved_by_id}`} leave={data} />;
}

function Detail({ leave }: { leave: LeaveOut }) {
  const update = useUpdateLeave(leave.id);
  const [reason, setReason] = useState(leave.reason ?? "");
  const [note, setNote] = useState(leave.note ?? "");
  const [approver, setApprover] = useState(leave.approved_by_id ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const live = leave.status === "recorded";
  const dirty = reason !== (leave.reason ?? "") || note !== (leave.note ?? "") || approver !== (leave.approved_by_id ?? "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(null);
    const parsed = leaveEditSchema.safeParse({ reason, note, approved_by_id: approver });
    if (!parsed.success) return setProblem(parsed.error.issues[0].message);
    try {
      await update.mutateAsync({ reason: parsed.data.reason || null, note: parsed.data.note || null, approved_by_id: parsed.data.approved_by_id || null });
      toast.success("Leave saved");
    } catch (err) {
      setProblem((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/people/leave" className={buttonVariants({ variant: "ghost", className: "-ml-3 mb-2 h-9" })}><ArrowLeft /> Leave</Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">{leave.type_name}</h1>
        {leave.status === "cancelled" ? <Badge variant="outline">Cancelled</Badge> : leave.over_balance ? <Badge variant="destructive">Over balance</Badge> : <Badge variant="secondary">Recorded</Badge>}
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Employee</dt><dd><Link href={`/people/employees/${leave.employee_id}`} className="text-primary hover:underline">{leave.employee_name ?? "Former employee"}</Link></dd>
        <dt className="text-muted-foreground">Dates</dt><dd>{dateSpan(leave)}</dd>
        <dt className="text-muted-foreground">Counts as</dt><dd>{daysText(leave.days)}</dd>
      </dl>

      {live ? (
        <form onSubmit={save} noValidate className="mt-6 flex flex-col gap-4">
          <ServerError message={problem} />
          <Field id="d-approved" label="Approved by (optional)"><EmployeePicker id="d-approved" value={approver} onChange={setApprover} optional exclude={leave.employee_id} placeholder="Nobody recorded" /></Field>
          <Field id="d-reason" label="Reason"><Input id="d-reason" className="h-10" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Field id="d-note" label="Note"><Textarea id="d-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <p className="text-xs text-muted-foreground">To change the dates or the leave type, cancel this and record it again.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="h-11" disabled={!dirty || update.isPending}>{update.isPending ? "Saving…" : "Save changes"}</Button>
            <Button type="button" variant="destructive" className="h-11" onClick={() => setCancelling(true)}>Cancel this leave</Button>
          </div>
        </form>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">This leave was cancelled, and its days are back in the balance. {leave.reason && `Reason it was taken: ${leave.reason}.`}</p>
      )}
      {cancelling && <CancelDialog leave={leave} onClose={() => setCancelling(false)} />}
    </div>
  );
}

function CancelDialog({ leave, onClose }: { leave: LeaveOut; onClose: () => void }) {
  const cancel = useCancelLeave(leave.id);
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Cancel this leave?</DialogTitle>
          <DialogDescription>{daysText(leave.days)} go back into {leave.employee_name ?? "the employee"}&apos;s balance, and the dates become free.</DialogDescription>
        </DialogHeader>
        <Field id="c-reason" label="Why is it cancelled? (optional)"><Input id="c-reason" className="h-10" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <DialogFooter className="gap-2">
          <Button variant="ghost" className="h-10" onClick={onClose}>Keep it</Button>
          <Button variant="destructive" className="h-10" disabled={cancel.isPending}
            onClick={async () => { try { await cancel.mutateAsync(reason.trim() || null); toast.success("Leave cancelled"); onClose(); } catch (e) { toast.error((e as Error).message); } }}>
            Cancel leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
