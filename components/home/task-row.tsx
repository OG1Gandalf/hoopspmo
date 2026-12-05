"use client";

import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { PriorityDot, TypeIcon } from "@/components/glyphs";
import { PlayTimerButton } from "@/components/time/timer-chip";
import { CATEGORY_CHIP, PRIORITIES, TASK_TYPES } from "@/lib/domain";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useLookups } from "@/lib/hooks/use-workspace-data";
import type { TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";

function dueInfo(dueDate: string | null, today: string): { text: string; tone: string } | null {
  if (!dueDate) return null;
  const days = differenceInCalendarDays(parseISO(dueDate), parseISO(today));
  if (days < 0) return { text: `Overdue ${-days}d`, tone: "text-overdue font-bold" };
  if (days === 0) return { text: "Due today", tone: "text-soon font-bold" };
  if (days === 1) return { text: "Due tomorrow", tone: "text-soon font-semibold" };
  return { text: format(parseISO(dueDate), "d MMM"), tone: "text-muted-foreground" };
}

export function TaskRow({ task, today }: { task: TaskCard; today: string }) {
  const { openTask } = useOpenTask();
  const { statusById, projectById, clientById } = useLookups();
  const due = dueInfo(task.dueDate, today);
  const project = projectById.get(task.projectId);
  const color = (project?.clientId ? clientById.get(project.clientId)?.brandColor : undefined) ?? project?.color ?? "#8b5cf6";
  const type = TASK_TYPES[task.type];
  const priority = PRIORITIES[task.priority];
  const status = statusById.get(task.statusId);

  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
      <button type="button" onClick={() => openTask(task.key)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span aria-hidden className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span aria-hidden title={type.label}>
          <TypeIcon type={task.type} className="size-4 text-muted-foreground" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{task.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="font-semibold tabular-nums">{task.key}</span>
            <span title={`${priority.label} priority`}>
              <PriorityDot priority={task.priority} />
              <span className="sr-only">{priority.label} priority</span>
            </span>
            {due ? <span className={due.tone}>{due.text}</span> : null}
          </p>
        </div>
        {status ? (
          <span className={cn("hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-block", CATEGORY_CHIP[status.category])}>
            {status.name}
          </span>
        ) : null}
      </button>
      <PlayTimerButton taskId={task.id} taskKey={task.key} />
    </li>
  );
}
