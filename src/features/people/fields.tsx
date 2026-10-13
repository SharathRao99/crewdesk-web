import { Label } from "@/components/ui/label";

/** A label, a control and its error message, laid out the same way everywhere in People. */
export function Field({ id, label, error, hint, children, className }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className ?? "flex flex-col gap-1.5"}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export const firstError = (errors: unknown[]) =>
  errors.map((e) => (typeof e === "string" ? e : (e as { message?: string })?.message)).filter(Boolean)[0] as string | undefined;

export function ServerError({ message }: { message: string | null }) {
  return message ? <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{message}</div> : null;
}
