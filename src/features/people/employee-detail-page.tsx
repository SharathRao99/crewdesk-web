"use client";

import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

import { EmployeeForm } from "./employee-form";
import { EmployeePanels } from "./employee-panels";
import { useEmployee } from "./queries";
import { EmployeeFormSkeleton } from "./skeletons";

/** One employee: header and the edit form. The server fetched them first, so there is normally no wait. */
export function EmployeeDetailPage({ id }: { id: string }) {
  const { data, isError, error, refetch } = useEmployee(id);
  if (isError && !data) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-lg font-semibold">Could not open this employee</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={() => refetch()} className={buttonVariants({ className: "h-10" })}>Try again</button>
          <Link href="/people/employees" className={buttonVariants({ variant: "outline", className: "h-10" })}>All employees</Link>
        </div>
      </div>
    );
  }
  if (!data) return <EmployeeFormSkeleton />;
  // A new key after each save, so the form starts again from what the server now holds.
  return <EmployeeForm key={data.updated_at} employee={data} aboveForm={<EmployeePanels employee={data} />} />;
}
