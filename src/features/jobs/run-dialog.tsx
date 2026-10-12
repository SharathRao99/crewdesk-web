"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { useStartRun } from "./queries";

const DEPTHS = [
  { value: "1", label: "Quick: the first page of each search (up to 100 per search)" },
  { value: "2", label: "Standard: two pages of each search" },
  { value: "4", label: "Thorough: four pages of each search" },
];

/** Choose how hard to look, then queue the run. The worker picks it up and it carries on in the background. */
export function RunDialog({ role, onClose, hint }: { role: string; onClose: () => void; hint?: string }) {
  const router = useRouter();
  const start = useStartRun();
  const [pages, setPages] = useState("2");
  const [stopAfter, setStopAfter] = useState("");
  const [removeStale, setRemoveStale] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const cap = stopAfter.trim() === "" ? 0 : Number(stopAfter);
  const capBad = stopAfter.trim() !== "" && !(Number.isInteger(cap) && cap >= 1 && cap <= 5000);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (capBad) return;
    setProblem(null);
    try {
      const job = await start.mutateAsync({ role, pages: Number(pages), max_candidates: cap, remove_stale: removeStale && cap === 0 });
      toast.success("Sourcing run queued. It carries on in the background.");
      onClose();
      router.push(`/hiring/jobs/${job.id}`);
    } catch (err) {
      setProblem((err as Error).message);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Find people for {role}</DialogTitle>
            <DialogDescription>
              The search runs in the background and can take a few hours. You can close this page, pause it, or cancel it at any time, and it always carries on from where it stopped. {hint}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label>How thorough</Label>
            <Select value={pages} items={DEPTHS} onValueChange={(v) => v && setPages(v)}>
              <SelectTrigger aria-label="How thorough" className="h-11 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{DEPTHS.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="stop-after">Stop after checking (optional)</Label>
            <Input id="stop-after" inputMode="numeric" className="h-11" placeholder="Everyone found" value={stopAfter} onChange={(e) => setStopAfter(e.target.value)} aria-invalid={capBad} />
            <p className="text-xs text-muted-foreground">Handy for a quick test run. Leave empty to check everyone.</p>
            {capBad && <p role="alert" className="text-sm text-destructive">Enter a whole number from 1 to 5000, or leave it empty.</p>}
          </div>

          <Label className="flex items-start gap-3 font-normal leading-snug">
            <Checkbox checked={removeStale && cap === 0} disabled={cap > 0} onCheckedChange={(v) => setRemoveStale(Boolean(v))} className="mt-0.5 size-5" />
            <span>
              Also remove people who no longer match
              <span className="block text-xs text-muted-foreground">Only people you have not contacted, and only if the whole run finishes without errors.</span>
            </span>
          </Label>

          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="h-10" disabled={start.isPending || capBad}>{start.isPending ? "Queuing…" : "Start run"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
