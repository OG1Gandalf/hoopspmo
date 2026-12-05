"use client";

import { ChevronDown, FolderKanban, Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OptionSelect } from "@/components/ui/option-select";
import type { Cycle, Project } from "@/lib/types";

type SwitcherProps = { current: Project | null; projects: Project[] };

export function ProjectSwitcher({ current, projects }: SwitcherProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="h-10 gap-2 rounded-xl px-3 text-base font-extrabold shadow-none" />}>
        {current ? (
          <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: current.color }} />
        ) : (
          <FolderKanban className="size-4 text-muted-foreground" aria-hidden />
        )}
        {current ? current.name : "All projects"}
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuItem render={<Link href="/board" />}>
          <FolderKanban aria-hidden /> All projects
        </DropdownMenuItem>
        {projects.map((p) => (
          <DropdownMenuItem key={p.id} render={<Link href={`/projects/${p.id}/board`} />}>
            <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="flex-1 truncate">{p.name}</span>
            <span className="text-xs font-bold text-muted-foreground">{p.key}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/projects" />}>
          <Settings2 aria-hidden /> Manage clients &amp; projects
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type CycleProps = { value: string; onChange: (value: string) => void; cycles: Cycle[] };

export function CycleSelect({ value, onChange, cycles }: CycleProps) {
  const active = cycles.find((c) => c.status === "active");
  const rank = { active: 0, planned: 1, completed: 2 } as const;
  return (
    <OptionSelect
      aria-label="Cycle"
      className="h-10 w-auto min-w-44 rounded-xl"
      value={value}
      onValueChange={(next) => onChange(next ?? "active")}
      options={[
        { value: "active", label: active ? active.name : "Active cycle (none running)" },
        { value: "all", label: "All cycles" },
        ...[...cycles]
          .sort((a, b) => rank[a.status] - rank[b.status] || b.startDate.localeCompare(a.startDate))
          .map((c) => ({ value: c.id, label: `${c.name}${c.status === "completed" ? " (done)" : ""}` })),
      ]}
    />
  );
}

export function NewTaskButton({ onClick }: { onClick: () => void }) {
  return (
    <Button onClick={onClick} className="h-10 rounded-xl px-4 font-semibold">
      <Plus aria-hidden /> New task
    </Button>
  );
}
