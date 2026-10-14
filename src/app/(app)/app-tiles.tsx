"use client";

import { ArrowRight } from "lucide-react";
import * as m from "motion/react-m";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MODULES, navFor, type ModuleId } from "@/modules/registry";

const list = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 380, damping: 30 } } };
const base = "flex min-h-40 flex-col rounded-xl border bg-card shadow-[0_1px_2px_oklch(0.25_0.06_277/0.06)] p-5 text-left";

/** The tiles on the Apps screen. Takes module ids (icons are looked up here: a server component cannot pass components down). */
export function AppTiles({ ids, role, canApprove }: { ids: ModuleId[]; role: string; canApprove: boolean }) {
  return (
    <m.ul variants={list} initial="hidden" animate="show" className="mt-8 grid gap-4 sm:grid-cols-2">
      {ids.map((id) => {
        const def = MODULES[id];
        const { label, tagline, icon: Icon, status } = def;
        const home = navFor(def, role, canApprove)[0].href; // an employee's People is their own page, not HR's
        const body = (
          <>
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-6" />
            </span>
            <span className="mt-4 flex items-center gap-2 text-lg font-semibold">
              {label}
              {status === "soon" && <Badge variant="secondary">Coming soon</Badge>}
            </span>
            <span className="mt-1 text-sm text-muted-foreground">{tagline}</span>
            {status === "ready" && (
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                Open <ArrowRight className="size-4" />
              </span>
            )}
          </>
        );
        return (
          <m.li key={id} variants={item}>
            {status === "ready" ? (
              <m.div whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
                <Link href={home} className={cn(base, "transition-[background-color,box-shadow,border-color] hover:border-primary/40 hover:bg-accent/40 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}>
                  {body}
                </Link>
              </m.div>
            ) : (
              <div className={cn(base, "opacity-70")} aria-disabled="true">{body}</div>
            )}
          </m.li>
        );
      })}
    </m.ul>
  );
}
