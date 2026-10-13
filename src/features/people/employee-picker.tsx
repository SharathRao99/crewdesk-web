"use client";

import { X } from "lucide-react";
import { useId, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { useEmployeeOptions } from "./queries";

/**
 * Pick an active employee by typing part of their name or number. A plain combobox: type to filter, arrow keys and Enter
 * (or a tap) to choose. Used for "who", and for the optional "approved by".
 */
export function EmployeePicker({
  id, value, onChange, optional = false, exclude, invalid, describedBy, placeholder = "Search by name or number",
}: {
  id: string; value: string; onChange: (employeeId: string) => void; optional?: boolean; exclude?: string; invalid?: boolean; describedBy?: string; placeholder?: string;
}) {
  const options = useEmployeeOptions();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const all = options.data ?? [];
  const selected = all.find((o) => o.id === value);
  const needle = text.trim().toLowerCase();
  const matches = all.filter((o) => o.id !== exclude && (!needle || `${o.name} ${o.employee_no}`.toLowerCase().includes(needle))).slice(0, 8);
  const shown = open ? text : selected ? `${selected.name} (${selected.employee_no})` : "";

  const choose = (employeeId: string) => { onChange(employeeId); setOpen(false); setText(""); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, matches.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && open && matches[active]) { e.preventDefault(); choose(matches[active].id); }
    else if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); setText(""); }
  };

  return (
    <div className="relative">
      <Input
        id={id} role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-invalid={invalid} aria-describedby={describedBy}
        aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].id}` : undefined}
        autoComplete="off" className={cn("h-10", optional && value && "pr-10")} placeholder={placeholder} value={shown} maxLength={60}
        onFocus={() => { setOpen(true); setActive(0); }}
        onBlur={() => { setOpen(false); setText(""); }}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); }}
        onKeyDown={onKey}
      />
      {optional && value && (
        <button type="button" aria-label="Clear" onClick={() => onChange("")} className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
          <X className="size-4" />
        </button>
      )}
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border bg-popover p-1 text-sm shadow-md">
          {options.isLoading && <li className="px-2 py-2 text-muted-foreground">Loading…</li>}
          {!options.isLoading && matches.length === 0 && <li className="px-2 py-2 text-muted-foreground">No one matches</li>}
          {matches.map((o, i) => (
            <li key={o.id} id={`${listId}-${o.id}`} role="option" aria-selected={o.id === value}>
              <button
                type="button" tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()} // keep the focus in the box, so choosing does not first close the list
                onClick={() => choose(o.id)}
                className={cn("flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-2 text-left", i === active ? "bg-accent" : "hover:bg-accent/60")}
              >
                <span className="truncate">{o.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{o.employee_no}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
