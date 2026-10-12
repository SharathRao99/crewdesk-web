import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <p className="text-sm text-muted-foreground">That page does not exist, or you do not have access to it.</p>
      <Link href="/" className={buttonVariants({ className: "h-10" })}>Back to your apps</Link>
    </main>
  );
}
