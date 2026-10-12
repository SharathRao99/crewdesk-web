import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const initialsOf = (label: string) => label.trim().slice(0, 2).toUpperCase() || "?";

/**
 * A person's avatar. `src` is the picture (a data URI the server drew, see getMe); until it exists, or if it
 * cannot show, the initials of `label` appear. `label` is also the accessible name; next to a visible name
 * pass `decorative`.
 */
export function UserAvatar({
  src, label, className, decorative = false,
}: { src?: string; label: string; className?: string; decorative?: boolean }) {
  return (
    <Avatar className={cn("size-10", className)} role={decorative ? "presentation" : "img"} aria-label={decorative ? undefined : label} aria-hidden={decorative || undefined}>
      {src && <AvatarImage src={src} alt="" />}
      <AvatarFallback>{initialsOf(label)}</AvatarFallback>
    </Avatar>
  );
}
