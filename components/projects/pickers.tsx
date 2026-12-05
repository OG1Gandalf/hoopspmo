"use client";

import { cn } from "@/lib/utils";

const COLORS = ["#7C3AED", "#EC4899", "#38BDF8", "#F59E0B", "#22C55E", "#EF4444", "#14B8A6", "#6366F1"];

export function ColorPicker({ value, onChange, label }: { value: string; onChange: (color: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn(
            "size-6 rounded-full outline-none ring-offset-2 ring-offset-popover focus-visible:ring-2 focus-visible:ring-ring",
            value === c && "ring-2 ring-foreground",
          )}
          style={{ backgroundColor: c }}
        />
      ))}
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        aria-label={`${label}: custom colour`}
        className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
      />
    </div>
  );
}

