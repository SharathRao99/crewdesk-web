import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { TopBar } from "@/components/shell/top-bar";
import { Badge } from "@/components/ui/badge";
import { getMe } from "@/lib/me";
import { cn } from "@/lib/utils";
import { modulesFor } from "@/modules/registry";

export const metadata = { title: "Apps" };

/** The Apps screen: one tile per module this user may open. */
export default async function AppsPage() {
  const me = await getMe();
  const modules = modulesFor(me.modules);
  return (
    <div className="flex min-h-svh flex-col">
      <TopBar title={me.tenant_name} inModule={false} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:py-12">
        <h1 className="text-2xl font-semibold tracking-tight">Your apps</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pick where you want to work. You stay signed in across all of them.</p>
        {modules.length === 0 ? (
          <p className="mt-8 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
            You do not have access to any app yet. Ask your administrator to add you.
          </p>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {modules.map(({ id, label, tagline, icon: Icon, nav, status }) => {
              const body = (
                <>
                  <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-6" />
                  </span>
                  <span className="mt-4 flex items-center gap-2 text-lg font-semibold">
                    {label}
                    {status === "soon" && <Badge variant="secondary">Coming soon</Badge>}
                  </span>
                  <span className="mt-1 text-sm text-muted-foreground">{tagline}</span>
                  {status === "ready" && (
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                      Open <ArrowRight className="size-4" />
                    </span>
                  )}
                </>
              );
              const base = "flex min-h-40 flex-col rounded-xl border bg-card p-5 text-left";
              return (
                <li key={id}>
                  {status === "ready" ? (
                    <Link href={nav[0].href} className={cn(base, "transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}>
                      {body}
                    </Link>
                  ) : (
                    <div className={cn(base, "opacity-70")} aria-disabled="true">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
