"use client";

import { Check, Shuffle } from "lucide-react";
import * as m from "motion/react-m";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/shell/me-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/user-avatar";
import { api, errorMessage } from "@/lib/api/browser";
import { AVATAR_STYLES, avatarSchema, randomSeed, type AvatarStyleId } from "@/lib/avatar";
import { avatarSrc } from "@/lib/avatar-render";
import { cn } from "@/lib/utils";

const OPTIONS = 8;

/** Draws the given seeds in one style. Each style loads on first use (two are over 100 KB); initials show until it is ready. */
function useDrawn(style: string, seeds: string[]): Record<string, string> {
  const [drawn, setDrawn] = useState<Record<string, string>>({});
  const key = `${style}|${seeds.join(",")}`;
  useEffect(() => {
    let current = true;
    Promise.all(seeds.map(async (seed) => [`${style}:${seed}`, await avatarSrc(style, seed)] as const))
      .then((pairs) => current && setDrawn((old) => ({ ...old, ...Object.fromEntries(pairs) })))
      .catch(() => {}); // a style that fails to load just keeps showing initials
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for style + seeds
  }, [key]);
  return drawn;
}
const fresh = () => Array.from({ length: OPTIONS }, () => randomSeed());

/** Pick an avatar: choose a style, then one of the faces drawn for it (Shuffle draws new ones). */
export function AvatarPicker({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const me = useMe();
  const router = useRouter();
  const known = AVATAR_STYLES.some((s) => s.id === me.avatar.style);
  const [style, setStyle] = useState<AvatarStyleId>(known ? (me.avatar.style as AvatarStyleId) : "thumbs");
  const [seed, setSeed] = useState(me.avatar.seed);
  const [options, setOptions] = useState(() => [me.avatar.seed, ...fresh().slice(1)]);
  const [saving, setSaving] = useState(false);

  const drawn = useDrawn(style, [...new Set([seed, ...options])]);
  const pic = (id: string) => drawn[`${style}:${id}`];

  const choice = avatarSchema.safeParse({ style, seed });
  const unchanged = style === me.avatar.style && seed === me.avatar.seed;

  const save = async () => {
    if (!choice.success) return;
    setSaving(true);
    try {
      const { error, response } = await api.PUT("/me/avatar", { body: choice.data });
      if (error) {
        toast.error(await errorMessage(error, response));
        return;
      }
      toast.success("Avatar updated");
      onOpenChange(false);
      router.refresh(); // re-reads who you are, so the new avatar shows everywhere
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Choose your avatar</DialogTitle>
          <DialogDescription>Pick a style, then a face. It is drawn on your device; nothing is uploaded.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4">
          <UserAvatar src={pic(seed)} label="Your avatar preview" className="size-20" />
          <div className="text-sm text-muted-foreground" aria-live="polite">{choice.success ? "This is how others will see you." : "Choose a face to continue."}</div>
        </div>

        <div role="radiogroup" aria-label="Style" className="flex flex-wrap gap-2">
          {AVATAR_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={style === s.id}
              onClick={() => setStyle(s.id)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                style === s.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div role="radiogroup" aria-label="Face" className="grid grid-cols-4 gap-3">
          {options.map((o, i) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={seed === o}
              aria-label={`Face ${i + 1}`}
              onClick={() => setSeed(o)}
              className="relative flex aspect-square items-center justify-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {seed === o && (
                <m.span layoutId="avatar-selected" className="absolute inset-0 rounded-xl border-2 border-primary bg-primary/10" transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <UserAvatar src={pic(o)} label={`F${i + 1}`} decorative className="relative size-14" />
              {seed === o && <Check className="absolute -right-1 -top-1 size-5 rounded-full bg-primary p-0.5 text-primary-foreground" aria-hidden />}
            </button>
          ))}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" className="h-10" onClick={() => setOptions(fresh())}>
            <Shuffle /> Shuffle
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="h-10" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="button" className="h-10" disabled={!choice.success || unchanged || saving} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
