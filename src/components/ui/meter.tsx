import { cn } from "@/lib/utils";
import type { MeterTone } from "@/lib/meter";
import { clamp01 } from "@/lib/meter";

const TONES: Record<MeterTone, { fill: string; track: string }> = {
  good: { fill: "from-indigo-500 to-violet-500", track: "bg-indigo-500/10 dark:bg-indigo-400/15" },
  warn: { fill: "from-amber-400 to-orange-500", track: "bg-amber-500/10 dark:bg-amber-400/15" },
  over: { fill: "from-red-500 to-rose-500", track: "bg-red-500/10 dark:bg-red-400/15" },
};

/**
 * A progress meter. The fill grows in when it appears and glides when the value changes (plain CSS, so it is there in the
 * server-rendered page and still for people who ask for reduced motion). The colour says how things are going.
 */
export function Meter({ value, tone = "good", label, className }: { value: number; tone?: MeterTone; label: string; className?: string }) {
  const pct = Math.round(clamp01(value) * 100);
  const t = TONES[tone];
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={cn("h-2.5 overflow-hidden rounded-full", t.track, className)}>
      <div className="h-full" style={{ width: `${pct}%`, transition: "width 700ms cubic-bezier(0.22, 1, 0.36, 1)" }}>
        <div className={cn("animate-bar-grow relative h-full w-full overflow-hidden rounded-full bg-gradient-to-r", t.fill)}>
          <span aria-hidden className="animate-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </div>
      </div>
    </div>
  );
}
