"use client";

import { Square, Timer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useActiveTimer, useElapsed, useTimerActions } from "@/lib/hooks/use-timer";
import { useTasks } from "@/lib/hooks/use-workspace-data";
import { formatElapsed } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";

export function TimerChip({ className }: { className?: string }) {
  const { data: timer } = useActiveTimer();
  const elapsed = useElapsed(timer?.startedAt ?? null);
  const { stop } = useTimerActions();
  const { tasks } = useTasks();
  if (!timer) return null;
  const task = tasks.find((t) => t.id === timer.taskId);

  return (
    <div className={cn("flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-card px-1.5 py-1 text-xs shadow-xs", className)}>
      <Timer className="size-3.5 text-primary" aria-hidden />
      <Link href={task ? `/task/${task.key}` : "/time"} className="font-semibold tabular-nums hover:underline">
        {formatElapsed(elapsed)}
        {task ? <span className="hidden sm:inline"> · {task.key}</span> : null}
      </Link>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Stop timer"
        onClick={() => void stop()}
        className="rounded-full"
      >
        <Square className="size-3 fill-current" />
      </Button>
    </div>
  );
}

export function PlayTimerButton({ taskId, taskKey }: { taskId: string; taskKey?: string }) {
  const { data: timer } = useActiveTimer();
  const { start, stop } = useTimerActions();
  const running = timer?.taskId === taskId;

  return (
    <Button
      size="icon-xs"
      variant={running ? "default" : "outline"}
      aria-label={running ? `Stop timer${taskKey ? ` on ${taskKey}` : ""}` : `Start timer${taskKey ? ` on ${taskKey}` : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        if (running) void stop();
        else void start(taskId);
      }}
      className="rounded-full"
    >
      {running ? <Square className="size-3 fill-current" /> : <Timer className="size-3.5" />}
    </Button>
  );
}
