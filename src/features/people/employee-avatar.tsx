"use client";

import { UserAvatar } from "@/components/user-avatar";
import { useAvatarSrc } from "@/lib/use-avatar-src";

/** An employee's avatar: always the same picture for the same person (drawn from their id), no setup needed. */
export function EmployeeAvatar({ id, name, className }: { id: string; name: string; className?: string }) {
  const src = useAvatarSrc("thumbs", id.slice(-12));
  return <UserAvatar src={src} label={name} decorative className={className} />;
}
