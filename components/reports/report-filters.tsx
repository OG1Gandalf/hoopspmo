"use client";

import { endOfMonth, format, parseISO, startOfMonth, subDays, subMonths } from "date-fns";
import { useIdentity } from "@/components/identity/identity-provider";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import type { ReportFilters } from "@/lib/reports";
import { weekRange } from "@/lib/utils/dates";

export const PRESETS = [
  { value: "this_week", label: "This week" },
  { value: "last_week", label: "Last week" },
  { value: "last_30", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_90", label: "Last 3 months" },
  { value: "custom", label: "Custom range" },
] as const;
export type Preset = (typeof PRESETS)[number]["value"];

export function rangeForPreset(preset: Preset, today: string, weekStartsOn: number): { start: string; end: string } | null {
  const d = parseISO(today);
  const iso = (date: Date) => format(date, "yyyy-MM-dd");
  switch (preset) {
    case "this_week":
      return weekRange(today, weekStartsOn);
    case "last_week":
      return weekRange(iso(subDays(parseISO(weekRange(today, weekStartsOn).start), 1)), weekStartsOn);
    case "last_30":
      return { start: iso(subDays(d, 29)), end: today };
    case "this_month":
      return { start: iso(startOfMonth(d)), end: iso(endOfMonth(d)) };
    case "last_90":
      return { start: iso(subMonths(d, 3)), end: today };
    case "custom":
      return null;
  }
}

export function ReportFiltersBar({
  preset,
  onPreset,
  filters,
  onChange,
}: {
  preset: Preset;
  onPreset: (preset: Preset) => void;
  filters: ReportFilters;
  onChange: (patch: Partial<ReportFilters>) => void;
}) {
  const { team } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const projects = meta.projects.filter((p) => !filters.clientId || p.clientId === filters.clientId);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3 shadow-xs print:hidden">
      <OptionSelect
        size="sm"
        className="w-40"
        aria-label="Date range"
        value={preset}
        onValueChange={(v) => onPreset((v ?? "this_week") as Preset)}
        options={PRESETS.map((p) => ({ value: p.value, label: p.label }))}
      />
      <Input
        type="date"
        aria-label="From"
        className="h-8 w-38"
        value={filters.start}
        max={filters.end}
        onChange={(e) => e.target.value && onChange({ start: e.target.value })}
      />
      <span className="text-xs text-muted-foreground">to</span>
      <Input
        type="date"
        aria-label="To"
        className="h-8 w-38"
        value={filters.end}
        min={filters.start}
        onChange={(e) => e.target.value && onChange({ end: e.target.value })}
      />
      <div className="mx-1 hidden h-6 w-px bg-border sm:block" />
      <OptionSelect
        size="sm"
        className="w-40"
        aria-label="Client"
        value={filters.clientId}
        onValueChange={(clientId) => onChange({ clientId, projectId: null })}
        noneLabel="All clients"
        options={meta.clients.map((c) => ({ value: c.id, label: c.name }))}
      />
      <OptionSelect
        size="sm"
        className="w-44"
        aria-label="Project"
        value={filters.projectId}
        onValueChange={(projectId) => onChange({ projectId })}
        noneLabel="All projects"
        options={projects.map((p) => ({ value: p.id, label: `${p.key} · ${p.name}` }))}
      />
      <OptionSelect
        size="sm"
        className="w-36"
        aria-label="Person"
        value={filters.personId}
        onValueChange={(personId) => onChange({ personId })}
        noneLabel="Everyone"
        options={team.map((m) => ({ value: m.id, label: m.full_name }))}
      />
    </div>
  );
}
