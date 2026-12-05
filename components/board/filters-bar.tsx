"use client";

import { CalendarRange, Search, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hasActiveFilters, type BoardFilters, type GroupBy } from "@/lib/board/filters";
import { PRIORITIES, TASK_TYPES } from "@/lib/domain";
import { useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { enabledTaskTypes } from "@/lib/settings";
import { PRIORITY_KEYS, type TaskPriority, type TaskType } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  filters: BoardFilters;
  onChange: (patch: Partial<BoardFilters>) => void;
};

const GROUP_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: "none", label: "No swimlanes" },
  { value: "assignee", label: "By assignee" },
  { value: "client", label: "By client" },
  { value: "priority", label: "By priority" },
];

export function FiltersBar({ filters, onChange }: Props) {
  const { team, me, workspace } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const [search, setSearch] = useState(filters.q);
  const [seenQ, setSeenQ] = useState(filters.q);
  // The last text we pushed into the URL: its echo must not overwrite what's being typed.
  const [pushedQ, setPushedQ] = useState(filters.q);

  // Follow outside changes to the URL (e.g. "Clear filters", a pasted link).
  if (filters.q !== seenQ) {
    setSeenQ(filters.q);
    if (filters.q !== pushedQ) setSearch(filters.q);
  }

  // Push typing to the URL after a short pause.
  useEffect(() => {
    if (search === filters.q) return;
    const id = window.setTimeout(() => {
      setPushedQ(search);
      onChange({ q: search });
    }, 250);
    return () => window.clearTimeout(id);
  }, [search, filters.q, onChange]);

  const toggleAssignee = (id: string, on: boolean) =>
    onChange({ assignees: on ? [...filters.assignees, id] : filters.assignees.filter((a) => a !== id) });

  const assigneeLabel =
    filters.assignees.length === 0
      ? "Anyone"
      : filters.assignees.length === 1
        ? (team.find((m) => m.id === filters.assignees[0])?.full_name.split(" ")[0] ?? "Unassigned")
        : `${filters.assignees.length} people`;

  const dueActive = filters.dueFrom !== null || filters.dueTo !== null;

  return (
    <div className="flex flex-wrap items-center gap-2" role="search" aria-label="Filter tasks">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks…"
          aria-label="Search tasks"
          className="h-8 w-48 rounded-xl pl-8"
        />
      </div>

      <Button
        size="sm"
        variant={filters.mine ? "default" : "outline"}
        aria-pressed={filters.mine}
        disabled={!me}
        onClick={() => onChange({ mine: !filters.mine })}
        className="rounded-xl"
      >
        Mine
      </Button>

      <Popover>
        <PopoverTrigger
          render={
            <Button size="sm" variant={filters.assignees.length ? "default" : "outline"} className="rounded-xl" />
          }
        >
          <UserRound aria-hidden /> {assigneeLabel}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56">
          {[...team.map((m) => ({ id: m.id, label: m.full_name, member: m })), { id: "none", label: "Unassigned", member: null }].map(
            (row) => (
              <label key={row.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted">
                <Checkbox
                  checked={filters.assignees.includes(row.id)}
                  onCheckedChange={(checked) => toggleAssignee(row.id, checked === true)}
                />
                {row.member ? <PersonAvatar person={row.member} size="sm" /> : <span aria-hidden className="size-6 rounded-full border border-dashed border-border" />}
                <span className="truncate font-medium">{row.label}</span>
              </label>
            ),
          )}
        </PopoverContent>
      </Popover>

      <OptionSelect
        size="sm"
        aria-label="Filter by client"
        className="w-auto min-w-28 rounded-xl"
        value={filters.client}
        onValueChange={(client) => onChange({ client })}
        noneLabel="All clients"
        options={meta.clients.filter((c) => !c.isArchived).map((c) => ({ value: c.id, label: c.name }))}
      />
      <OptionSelect
        size="sm"
        aria-label="Filter by type"
        className="w-auto min-w-24 rounded-xl"
        value={filters.type}
        onValueChange={(type) => onChange({ type: type as TaskType | null })}
        noneLabel="All types"
        options={enabledTaskTypes(workspace.settings).map((t) => ({ value: t, label: TASK_TYPES[t].label }))}
      />
      <OptionSelect
        size="sm"
        aria-label="Filter by priority"
        className="w-auto min-w-28 rounded-xl"
        value={filters.priority}
        onValueChange={(priority) => onChange({ priority: priority as TaskPriority | null })}
        noneLabel="Any priority"
        options={PRIORITY_KEYS.map((p) => ({ value: p, label: PRIORITIES[p].label }))}
      />
      {meta.labels.length > 0 ? (
        <OptionSelect
          size="sm"
          aria-label="Filter by label"
          className="w-auto min-w-24 rounded-xl"
          value={filters.label}
          onValueChange={(label) => onChange({ label })}
          noneLabel="All labels"
          options={meta.labels.map((l) => ({ value: l.id, label: l.name }))}
        />
      ) : null}

      <Popover>
        <PopoverTrigger render={<Button size="sm" variant={dueActive ? "default" : "outline"} className="rounded-xl" />}>
          <CalendarRange aria-hidden /> {dueActive ? `${filters.dueFrom ?? "…"} → ${filters.dueTo ?? "…"}` : "Due date"}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64">
          <label className="grid gap-1 text-xs font-semibold">
            Due from
            <Input type="date" value={filters.dueFrom ?? ""} onChange={(e) => onChange({ dueFrom: e.target.value || null })} />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Due until
            <Input type="date" value={filters.dueTo ?? ""} onChange={(e) => onChange({ dueTo: e.target.value || null })} />
          </label>
          {dueActive ? (
            <Button size="sm" variant="ghost" onClick={() => onChange({ dueFrom: null, dueTo: null })}>
              Clear dates
            </Button>
          ) : null}
        </PopoverContent>
      </Popover>

      <OptionSelect
        size="sm"
        aria-label="Group board by"
        className={cn("w-auto min-w-32 rounded-xl", filters.group !== "none" && "border-primary text-primary")}
        value={filters.group}
        onValueChange={(group) => onChange({ group: (group ?? "none") as GroupBy })}
        options={GROUP_OPTIONS}
      />

      {hasActiveFilters(filters) ? (
        <Button
          size="sm"
          variant="ghost"
          className="rounded-xl"
          onClick={() => {
            setSearch("");
            setPushedQ("");
            onChange({
              assignees: [], client: null, type: null, priority: null, label: null,
              dueFrom: null, dueTo: null, mine: false, q: "",
            });
          }}
        >
          <X aria-hidden /> Clear filters
        </Button>
      ) : null}
    </div>
  );
}
