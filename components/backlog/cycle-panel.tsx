"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CalendarRange, Rocket } from "lucide-react";
import Link from "next/link";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { capacityHours, committedHours, daysLeft, formatHours } from "@/lib/cycle";
import type { Cycle, TaskCard, TeamMember } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CapacityBar } from "./capacity-bar";
import { BacklogRow } from "./backlog-row";

type Props = {
  cycle: Cycle | null;
  tasks: TaskCard[];
  team: TeamMember[];
  today: string;
  selected: Set<string>;
  onToggle: (task: TaskCard, event: React.MouseEvent) => void;
  onOpen: (key: string) => void;
  stripFor: (task: TaskCard) => string;
  assigneeOf: (task: TaskCard) => TeamMember | undefined;
  statusName: (task: TaskCard) => string;
  isDone: (task: TaskCard) => boolean;
};

export function CyclePanel({
  cycle,
  tasks,
  team,
  today,
  selected,
  onToggle,
  onOpen,
  stripFor,
  assigneeOf,
  statusName,
  isDone,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: "cycle-drop", data: { zone: "cycle" } });
  const committed = committedHours(tasks);
  const capacity = capacityHours(team.length);

  if (!cycle) {
    return (
      <div className="rounded-2xl bg-card p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
            <CalendarRange className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">No cycle to plan into</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a weekly cycle, then drag tasks here from the backlog.
            </p>
            <Button nativeButton={false} render={<Link href="/cycles" />} className="mt-3 rounded-xl">
              Open Weekly Cycle
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-2xl bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {cycle.status === "active" ? "This week" : "Up next"}
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight">{cycle.name}</h2>
          {cycle.goal ? <p className="mt-1 text-sm text-muted-foreground">{cycle.goal}</p> : null}
          {cycle.status === "active" ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {daysLeft(cycle.endDate, today) === 1 ? "1 day left" : `${daysLeft(cycle.endDate, today)} days left`}
            </p>
          ) : null}
        </div>
        <Button nativeButton={false} variant="outline" size="sm" render={<Link href="/cycles" />} className="rounded-xl">
          <Rocket className="size-3.5" />
          Cycle view
        </Button>
      </div>
      <div className="mt-3 max-w-md">
        <CapacityBar committed={committed} capacity={capacity} />
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "mt-4 min-h-16 overflow-x-auto rounded-xl border border-dashed border-border p-2",
          isOver && "border-primary bg-primary/5",
        )}
      >
        {tasks.length === 0 ? (
          <p className="px-2 py-4 text-center text-sm text-muted-foreground">
            Drag tasks here · {formatHours(capacity)} across {team.length} {team.length === 1 ? "person" : "people"}
          </p>
        ) : (
          <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-1">
              {tasks.map((task) => (
                <li key={task.id}>
                  <BacklogRow
                    task={task}
                    selected={selected.has(task.id)}
                    onToggle={(event) => onToggle(task, event)}
                    onOpen={() => onOpen(task.key)}
                    sortable={false}
                    stripColor={stripFor(task)}
                    assignee={assigneeOf(task)}
                    team={team}
                    today={today}
                    isDone={isDone(task)}
                    statusName={statusName(task)}
                  />
                </li>
              ))}
            </ul>
          </SortableContext>
        )}
      </div>
      {team.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {team.map((person) => {
            const hours = committedHours(tasks.filter((t) => t.assigneeId === person.id));
            return (
              <li key={person.id} className="flex items-center gap-1.5 rounded-full bg-muted px-2 py-1 text-xs">
                <PersonAvatar person={person} size="sm" />
                <span className="font-medium">{person.full_name.split(" ")[0]}</span>
                <span className="tabular-nums text-muted-foreground">{formatHours(hours)}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
