import { Skeleton } from "@/components/ui/skeleton";

// Shown while the signed-in layout checks who you are. Same shape as the Apps screen.
export default function Loading() {
  return (
    <div className="flex min-h-svh flex-col" aria-busy="true">
      <span className="sr-only">Loading</span>
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="ml-auto size-10 rounded-full" />
      </div>
      <div className="mx-auto w-full max-w-4xl px-4 py-12">
        <Skeleton className="h-8 w-40" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
