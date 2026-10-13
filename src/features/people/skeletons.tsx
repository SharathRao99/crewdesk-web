import { Skeleton } from "@/components/ui/skeleton";

/** The employees list while it loads: same header, filter row and row height as the real thing, so nothing jumps. */
export function EmployeeListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4" aria-busy="true">
      <span className="sr-only">Loading employees</span>
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-36" />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Skeleton className="h-10 flex-1" />
        <Skeleton className="h-10 sm:w-40" />
        <Skeleton className="h-10 sm:w-44" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}

export function EmployeeFormSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4" aria-busy="true">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    </div>
  );
}
