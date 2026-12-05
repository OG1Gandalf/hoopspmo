"use client";

import {
  ArrowRightLeft, CalendarRange, Copy, ExternalLink, Flag, Link2, MoreHorizontal, Trash2, UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PriorityDot } from "@/components/glyphs";
import { PRIORITIES } from "@/lib/domain";
import { sortByBoardRank } from "@/lib/board/ranks";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { PRIORITY_KEYS, type TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  task: TaskCard;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
};

export function TaskCardMenu({ task, open, onOpenChange, className }: Props) {
  const { team, me } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const { tasks } = useTasks();
  const { updateTask, moveTask, duplicateTask, deleteTask } = useTaskActions();
  const { openTask } = useOpenTask();

  const columnOf = (statusId: string) =>
    sortByBoardRank(tasks.filter((t) => t.statusId === statusId && t.id !== task.id));

  // A project's own columns if it has any, otherwise the workspace defaults.
  const ownStatuses = meta.statuses.filter((s) => s.projectId === task.projectId);
  const statuses = (ownStatuses.length ? ownStatuses : meta.statuses.filter((s) => s.projectId === null)).sort(
    (a, b) => a.position - b.position,
  );
  const cycles = meta.cycles.filter((c) => c.status !== "completed");

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/task/${task.key}`);
    toast.success(`Link to ${task.key} copied`);
  };

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={`Actions for ${task.key}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className={cn(
              "grid size-7 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              className,
            )}
          />
        }
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => openTask(task.key)}>
          <ExternalLink aria-hidden /> Open
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <UserRound aria-hidden /> Assign to…
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            {me ? (
              <DropdownMenuItem onClick={() => void updateTask(task, { assigneeId: me.id })}>
                <PersonAvatar person={me} size="sm" /> Me
              </DropdownMenuItem>
            ) : null}
            {team
              .filter((m) => m.id !== me?.id)
              .map((m) => (
                <DropdownMenuItem key={m.id} onClick={() => void updateTask(task, { assigneeId: m.id })}>
                  <PersonAvatar person={m} size="sm" /> {m.full_name}
                </DropdownMenuItem>
              ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void updateTask(task, { assigneeId: null })}>Unassigned</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Flag aria-hidden /> Priority
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {PRIORITY_KEYS.map((p) => (
              <DropdownMenuItem key={p} onClick={() => void updateTask(task, { priority: p })}>
                <PriorityDot priority={p} /> {PRIORITIES[p].label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ArrowRightLeft aria-hidden /> Move to…
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            {statuses.map((s) => (
              <DropdownMenuItem
                key={s.id}
                disabled={s.id === task.statusId}
                onClick={() => {
                  const column = columnOf(s.id);
                  void moveTask({ task, toStatusId: s.id, columnTasks: column, toIndex: column.length });
                }}
              >
                {s.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <CalendarRange aria-hidden /> Cycle
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            {cycles.map((c) => (
              <DropdownMenuItem
                key={c.id}
                disabled={c.id === task.cycleId}
                onClick={() => void updateTask(task, { cycleId: c.id })}
              >
                {c.name}
              </DropdownMenuItem>
            ))}
            {cycles.length ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              disabled={task.cycleId === null}
              onClick={async () => {
                if (await updateTask(task, { cycleId: null })) toast(`${task.key} moved to the backlog`);
              }}
            >
              Backlog (no cycle)
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void copyLink()}>
          <Link2 aria-hidden /> Copy link
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void duplicateTask(task, columnOf(task.statusId))}>
          <Copy aria-hidden /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => void deleteTask(task)}>
          <Trash2 aria-hidden /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
