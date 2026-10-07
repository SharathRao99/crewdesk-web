"use client";

import { X } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  onBlur?: () => void;
  placeholder?: string;
  max?: number;
  invalid?: boolean;
  describedBy?: string;
};

/** A list of short words: type one and press Enter or a comma. Pasting a comma-separated list works too. */
export function TagInput({ id, value, onChange, onBlur, placeholder, max = 30, invalid, describedBy }: Props) {
  const [draft, setDraft] = useState("");

  const add = (raw: string) => {
    const parts = raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    for (const part of parts) {
      if (next.length >= max) break;
      if (!next.some((v) => v.toLowerCase() === part.toLowerCase())) next.push(part);
    }
    onChange(next);
    setDraft("");
  };

  return (
    <div className={cn("flex flex-col gap-2")}>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Added">
          {value.map((item) => (
            <li key={item} className="inline-flex items-center gap-1 rounded-full border bg-secondary py-1 pl-3 pr-1 text-sm">
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                className="inline-flex size-6 items-center justify-center rounded-full hover:bg-background"
                onClick={() => onChange(value.filter((v) => v !== item))}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        value={draft}
        className="h-11"
        placeholder={value.length >= max ? `Up to ${max}` : placeholder}
        disabled={value.length >= max}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault(); // Enter adds the word; it must not submit the form
            add(draft);
          } else if (e.key === "Backspace" && draft === "" && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          add(draft);
          onBlur?.();
        }}
      />
    </div>
  );
}
