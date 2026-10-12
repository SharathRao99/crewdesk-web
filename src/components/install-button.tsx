"use client";

import { Download, Share } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const noop = () => () => {};
const standaloneNow = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const iosNow = () => /iPad|iPhone|iPod/.test(navigator.userAgent);

/**
 * "Install app" button. Chrome, Edge and Android offer a real install prompt; iOS Safari has none,
 * so there it shows the Add to Home Screen steps. Hidden once the app is installed or when the
 * browser cannot install it.
 */
export function InstallButton({ label = "Install app", className }: { label?: string; className?: string }) {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const standalone = useSyncExternalStore(noop, standaloneNow, () => false);
  const ios = useSyncExternalStore(noop, iosNow, () => false);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    const onInstalled = () => { setInstalled(true); setEvent(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone || installed) return null;

  if (event) {
    return (
      <Button
        type="button"
        variant="outline"
        className={className ?? "h-10"}
        onClick={async () => { await event.prompt(); await event.userChoice; setEvent(null); }}
      >
        <Download /> {label}
      </Button>
    );
  }

  if (ios) {
    return (
      <Popover>
        <PopoverTrigger render={<Button type="button" variant="outline" className={className ?? "h-10"} />}>
          <Download /> {label}
        </PopoverTrigger>
        <PopoverContent className="w-72 text-sm">
          <p className="font-medium">Install on iPhone or iPad</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Tap the Share button <Share className="inline size-4 align-text-bottom" /> in Safari.</li>
            <li>Choose <b>Add to Home Screen</b>.</li>
            <li>Tap <b>Add</b>.</li>
          </ol>
        </PopoverContent>
      </Popover>
    );
  }
  return null;
}
