"use client";

import { KeyRound, LogOut, Smile } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, useTransition } from "react";

import { useMe } from "@/components/shell/me-context";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { logout } from "@/features/auth/actions";

const AvatarPicker = dynamic(() => import("@/features/profile/avatar-picker").then((mod) => mod.AvatarPicker)); // loaded only when opened

/** The account menu in the top bar: your avatar, who you are, change avatar, change password, sign out. */
export function UserMenu() {
  const me = useMe();
  const [pending, start] = useTransition();
  const [picking, setPicking] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account menu"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <UserAvatar src={me.avatar_src} label={me.email} decorative />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
              <span className="truncate text-sm font-medium text-foreground" title={me.email}>{me.email}</span>
              <span className="text-xs font-normal capitalize text-muted-foreground">{me.role === "employee" && me.can_approve ? "manager" : me.role} · {me.tenant_name}</span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="min-h-10" onClick={() => setPicking(true)}>
            <Smile /> Change avatar
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-10" render={<Link href="/change-password" />}>
            <KeyRound /> Change password
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-10" variant="destructive" disabled={pending} onClick={() => start(() => logout())}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {picking && <AvatarPicker open onOpenChange={setPicking} />}
    </>
  );
}
