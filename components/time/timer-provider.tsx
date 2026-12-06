"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTasks } from "@/lib/hooks/use-workspace-data";
import { TIMER_STALE_MS, useActiveTimer, useElapsed, useTimerActions } from "@/lib/hooks/use-timer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDuration } from "@/lib/utils/dates";

function promptKey(userId: string, startedAt: string) {
  return `hoops.timer-prompted.${userId}.${startedAt}`;
}

/** Watches the running timer and asks after 4 hours whether to keep going or trim. */
export function TimerProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <StaleTimerPrompt />
    </>
  );
}

function StaleTimerPrompt() {
  const { data: timer } = useActiveTimer();
  const elapsed = useElapsed(timer?.startedAt ?? null);
  const { stop } = useTimerActions();
  // Only pull the full task list when a timer is actually running.
  const { tasks } = useTasks({ enabled: Boolean(timer) });
  const [open, setOpen] = useState(false);
  const seen = useRef<string | null>(null);

  const task = timer ? tasks.find((t) => t.id === timer.taskId) : undefined;
  const key = timer ? `${timer.userId}:${timer.startedAt}` : null;

  useEffect(() => {
    if (!timer || elapsed < TIMER_STALE_MS) return;
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(promptKey(timer.userId, timer.startedAt))) return;
    if (seen.current === key) return;
    seen.current = key;
    setOpen(true);
  }, [elapsed, key, timer]);

  if (!timer) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Still working{task ? ` on ${task.key}` : ""}?</DialogTitle>
          <DialogDescription>
            This timer has been running for {formatDuration(Math.round(elapsed / 60_000))}. You can keep it going or
            save 4 hours and stop.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              if (timer) window.localStorage.setItem(promptKey(timer.userId, timer.startedAt), "1");
              setOpen(false);
            }}
          >
            Keep going
          </Button>
          <Button
            onClick={async () => {
              await stop(4 * 60);
              setOpen(false);
            }}
          >
            Trim to 4h and stop
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
