"use client";

import { LayoutGrid } from "lucide-react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useMe } from "@/components/shell/me-context";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { isActive } from "@/features/jobs/progress";
import { useRequestSummary } from "@/features/people/request-queries";
import { useJobs } from "@/features/jobs/queries";
import { MODULES, canSwitchApps, navFor, type ModuleId } from "@/modules/registry";

/** Number of sourcing runs in progress, shown on the Hiring "Sourcing runs" link. */
function ActiveRunsBadge() {
  const active = useJobs().data?.filter(isActive).length ?? 0;
  return active > 0 ? <SidebarMenuBadge aria-label={`${active} active`}>{active}</SidebarMenuBadge> : null;
}

/** Number of requests waiting for a decision, shown on the requests link for the people who decide them. */
function PendingRequestsBadge() {
  const pending = useRequestSummary().data?.pending ?? 0;
  // The number pops each time it changes, so a new request does not go unnoticed.
  return pending > 0 ? (
    <SidebarMenuBadge aria-label={`${pending} waiting`}>
      <m.span key={pending} initial={{ scale: 1.7 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 16 }} className="inline-block">{pending}</m.span>
    </SidebarMenuBadge>
  ) : null;
}

/** The left menu of one module, built from the module registry. */
export function ModuleSidebar({ moduleId }: { moduleId: ModuleId }) {
  const def = MODULES[moduleId]; // looked up here: icon components cannot be passed from a server component
  const pathname = usePathname();
  const me = useMe();
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false); // on phones the menu is a drawer: close it after choosing
  const items = navFor(def, me.role, me.can_approve);
  // Only the most specific link is marked: "My leave" (/people/me) must not light up on "Leave history" (/people/me/leave).
  const current = items.filter((i) => pathname === i.href || pathname.startsWith(i.href + "/")).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-4">
        <div className="text-base font-semibold leading-tight">{me.tenant_name}</div>
        <div className="text-xs text-muted-foreground">{def.label}</div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{def.label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map(({ href, label, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    size="lg"
                    isActive={href === current}
                    render={<Link href={href} onClick={close} />}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {def.id === "hiring" && href === "/hiring/jobs" && <ActiveRunsBadge />}
                  {def.id === "people" && href === "/people/requests" && <PendingRequestsBadge />}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {canSwitchApps(me.modules) && (
      <SidebarFooter className="border-t p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" onClick={close} />}>
              <LayoutGrid />
              <span>All apps</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      )}
    </Sidebar>
  );
}
