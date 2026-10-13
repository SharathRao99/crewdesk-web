import { format, parseISO } from "date-fns";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const formatDate = (iso: string) => format(parseISO(iso), "d MMM yyyy");

export function StatusBadge({ status }: { status: string }) {
  return status === "active" ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>;
}

export function NotAvailable() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-lg font-semibold">Only HR administrators can open this</h1>
      <p className="mt-2 text-sm text-muted-foreground">You can see your own leave, balance and holidays instead.</p>
      <Link href="/people/me" className={buttonVariants({ className: "mt-4 h-10" })}>Go to my leave</Link>
    </div>
  );
}

export function NotAnApprover() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-lg font-semibold">There is nothing for you to approve</h1>
      <p className="mt-2 text-sm text-muted-foreground">Requests are decided by HR, and by a person&apos;s reporting manager when the company allows it.</p>
      <Link href="/people/me" className={buttonVariants({ className: "mt-4 h-10" })}>Go to my leave</Link>
    </div>
  );
}
