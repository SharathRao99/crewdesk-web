import { TopBar } from "@/components/shell/top-bar";
import { getMe } from "@/lib/me";
import { modulesFor } from "@/modules/registry";

import { AppTiles } from "./app-tiles";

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
          <AppTiles ids={modules.map((m) => m.id)} role={me.role} canApprove={me.can_approve} />
        )}
      </main>
    </div>
  );
}
