import { redirect } from "next/navigation";

import { AppSidebar } from "@/components/app-sidebar";
import { InstallButton } from "@/components/install-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { JobsWatcher } from "@/features/jobs/jobs-watcher";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { serverApi } from "@/lib/api/server";
import { apiHeaders, requireSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession(); // the real check; the proxy file only redirects optimistically
  const { data: me, response } = await serverApi(apiHeaders(session)).GET("/me");
  // The API no longer accepts this user (disabled, or the company was switched off).
  if (response.status === 401 || response.status === 403) redirect("/signout");
  if (!me) throw new Error("The API is unavailable");

  return (
    <SidebarProvider>
      <AppSidebar tenantName={me.tenant_name} email={me.email} role={me.role} />
      <JobsWatcher />
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="size-10" />
          <span className="min-w-0 truncate text-sm font-medium">{me.tenant_name}</span>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <InstallButton />
            <ThemeToggle />
          </div>
        </header>
        <div className="flex-1 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
