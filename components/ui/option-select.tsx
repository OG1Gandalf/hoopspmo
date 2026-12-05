"use client";

import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type Option = { value: string; label: ReactNode };

const NONE = "__none__";

type Props = {
  value: string | null;
  onValueChange: (value: string | null) => void;
  options: Option[];
  /** When set, adds an option that clears the value (shown with this label). */
  noneLabel?: ReactNode;
  placeholder?: string;
  className?: string;
  size?: "sm" | "default";
  disabled?: boolean;
  "aria-label"?: string;
};

/** A small wrapper over the Select primitive for the common "pick one of these" case. */
export function OptionSelect({
  value,
  onValueChange,
  options,
  noneLabel,
  placeholder,
  className,
  size = "default",
  disabled,
  ...rest
}: Props) {
  const all: Option[] = noneLabel !== undefined ? [{ value: NONE, label: noneLabel }, ...options] : options;
  return (
    <Select
      value={value ?? (noneLabel !== undefined ? NONE : null)}
      onValueChange={(next) => onValueChange(next === NONE || next === null ? null : String(next))}
      items={all.map((o) => ({ value: o.value, label: o.label }))}
      disabled={disabled}
    >
      <SelectTrigger size={size} aria-label={rest["aria-label"]} className={cn("w-full", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {all.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
