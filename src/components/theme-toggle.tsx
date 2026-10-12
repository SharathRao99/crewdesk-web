"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const ORDER = ["light", "dark", "system"] as const;
const LABEL = { light: "Light", dark: "Dark", system: "System" } as const;
const ICON = { light: Sun, dark: Moon, system: Monitor } as const;

const noop = () => () => {};

/** One button that cycles light, dark, system. The choice is remembered by next-themes. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme = "system", setTheme } = useTheme();
  // The saved theme is unknown on the server, so show a neutral icon until the browser has hydrated.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const current = mounted && (ORDER as readonly string[]).includes(theme) ? (theme as (typeof ORDER)[number]) : "system";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const Icon = ICON[current];
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={className ?? "size-10"}
      onClick={() => setTheme(next)}
      aria-label={`Theme: ${LABEL[current]}. Switch to ${LABEL[next]}`}
      title={`Theme: ${LABEL[current]}`}
    >
      <Icon />
    </Button>
  );
}
