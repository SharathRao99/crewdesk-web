import { format, parseISO } from "date-fns";

import { Badge } from "@/components/ui/badge";

export const formatDate = (iso: string) => format(parseISO(iso), "d MMM yyyy");

export function StatusBadge({ status }: { status: string }) {
  return status === "active" ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>;
}

export function NotAvailable() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-lg font-semibold">Only HR administrators can open this</h1>
      <p className="mt-2 text-sm text-muted-foreground">Your own leave and profile will be here soon.</p>
    </div>
  );
}
