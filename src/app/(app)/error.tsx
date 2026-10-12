"use client";

import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">The server could not be reached. Check that the API is running, then try again.</p>
      <div className="flex gap-2">
        <Button className="h-10" onClick={reset}>Try again</Button>
        <Link href="/" className={buttonVariants({ variant: "outline", className: "h-10" })}>All apps</Link>
      </div>
    </div>
  );
}
