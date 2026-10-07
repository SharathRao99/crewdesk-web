"use client";

import { Briefcase, KeyRound, LogOut, Mail, Radar, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { logout } from "@/features/auth/actions";
import { isActive } from "@/features/jobs/progress";
import { useJobs } from "@/features/jobs/queries";

const NAV = [
  { href: "/candidates", label: "Candidates", icon: Users },
  { href: "/roles", label: "Roles and budget", icon: Briefcase },
  { href: "/jobs", label: "Sourcing runs", icon: Radar },
  { href: "/templates", label: "Email templates", icon: Mail },
];

export function AppSidebar({ tenantName, email, role }: { tenantName: string; email: string; role: string }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const active = useJobs().data?.filter(isActive).length ?? 0;
  const close = () => setOpenMobile(false); // on phones the menu is a drawer: close it after choosing
  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-4">
        <div className="text-base font-semibold leading-tight">{tenantName}</div>
        <div className="text-xs text-muted-foreground">Talent Sourcer</div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Hiring</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map(({ href, label, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    size="lg"
                    isActive={pathname === href || pathname.startsWith(href + "/")}
                    render={<Link href={href} onClick={close} />}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                  {href === "/jobs" && active > 0 && <SidebarMenuBadge aria-label={`${active} active`}>{active}</SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="gap-2 border-t p-4">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium" title={email}>{email}</div>
          <div className="text-xs capitalize text-muted-foreground">{role}</div>
        </div>
        <div className="flex gap-2">
          <Link href="/change-password" onClick={close} className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 flex-1" })}>
            <KeyRound /> Password
          </Link>
          <form action={logout} className="flex-1">
            <Button type="submit" variant="outline" size="sm" className="h-9 w-full">
              <LogOut /> Sign out
            </Button>
          </form>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
