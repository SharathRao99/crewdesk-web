import { notFound, redirect } from "next/navigation";

import { ModuleSidebar } from "@/components/shell/module-sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getMe } from "@/lib/me";
import { MODULES, canSwitchApps, type ModuleId } from "@/modules/registry";

/**
 * The frame around one module: the guard (a user without access goes back to the Apps screen; the API
 * refuses them too), the module's sidebar and the top bar. Used by each module's layout.
 */
export async function ModuleShell({ moduleId, children }: { moduleId: ModuleId; children: React.ReactNode }) {
  const def = MODULES[moduleId];
  if (!def) notFound();
  const me = await getMe(); // cached for the request: the parent layout already asked
  if (!me.modules.includes(moduleId)) redirect("/");
  return (
    <SidebarProvider>
      <ModuleSidebar moduleId={moduleId} />
      <SidebarInset className="min-w-0">
        <TopBar title={`${me.tenant_name} · ${def.label}`} inModule canSwitch={canSwitchApps(me.modules)} />
        <div className="flex-1 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
