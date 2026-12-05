"use client";

import type { LucideIcon } from "lucide-react";
import { AlarmClock, CalendarDays, CircleAlert, Rocket } from "lucide-react";
import type { TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useLookups } from "@/lib/hooks/use-workspace-data";
import { TaskRow } from "./task-row";

type Group = { id: string; title: string; icon: LucideIcon; tone: string; tasks: TaskCard[] };

function byDueDate(a: TaskCard, b: TaskCard) {
  return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
}

function groupTasks(
  tasks: TaskCard[],
  today: string,
  activeCycleId: string | null,
  isDone: (task: TaskCard) => boolean,
): Group[] {
  const open = tasks.filter((t) => !isDone(t));
  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  const dueToday = open.filter((t) => t.dueDate === today);
  const placed = new Set([...overdue, ...dueToday].map((t) => t.id));
  const thisCycle = open.filter((t) => !placed.has(t.id) && activeCycleId && t.cycleId === activeCycleId);
  thisCycle.forEach((t) => placed.add(t.id));
  const later = open.filter((t) => !placed.has(t.id));

  return [
    { id: "overdue", title: "Overdue", icon: CircleAlert, tone: "text-overdue", tasks: overdue.sort(byDueDate) },
    { id: "today", title: "Due today", icon: AlarmClock, tone: "text-soon", tasks: dueToday },
    { id: "cycle", title: "This cycle", icon: Rocket, tone: "text-foreground", tasks: thisCycle.sort(byDueDate) },
    { id: "later", title: "Later", icon: CalendarDays, tone: "text-muted-foreground", tasks: later.sort(byDueDate) },
  ].filter((g) => g.tasks.length > 0);
}

export function MyTasks({ tasks, today, activeCycleId }: { tasks: TaskCard[]; today: string; activeCycleId: string | null }) {
  const { statusById } = useLookups();
  const groups = groupTasks(tasks, today, activeCycleId, (t) => statusById.get(t.statusId)?.category === "done");

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
        <p className="text-sm font-bold text-muted-foreground">All clear</p>
        <p className="mt-2 font-bold">No tasks here</p>
        <p className="text-sm text-muted-foreground">Nothing is assigned to you right now.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`}>
          <h3 id={`group-${group.id}`} className={cn("mb-2 flex items-center gap-2 text-sm font-extrabold", group.tone)}>
            <group.icon className="size-4" aria-hidden />
            {group.title}
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground">
              {group.tasks.length}
            </span>
          </h3>
          <ul className="space-y-2">
            {group.tasks.map((task) => (
              <TaskRow key={task.id} task={task} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
