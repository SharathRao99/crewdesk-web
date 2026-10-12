"use client";

import { KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";

import { useMe } from "@/components/shell/me-context";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout } from "@/features/auth/actions";

function initials(email: string) {
  return email.slice(0, 2).toUpperCase();
}

/** The account menu in the top bar: who you are, change password, sign out. */
export function UserMenu() {
  const me = useMe();
  const [pending, start] = useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {initials(me.email)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="truncate text-sm font-medium text-foreground" title={me.email}>{me.email}</span>
            <span className="text-xs font-normal capitalize text-muted-foreground">{me.role} · {me.tenant_name}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-10" render={<Link href="/change-password" />}>
          <KeyRound /> Change password
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-10" variant="destructive" disabled={pending} onClick={() => start(() => logout())}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
