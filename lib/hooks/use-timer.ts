"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { showXp } from "@/lib/fun";
import { fetchActiveTimer, startTimer, stopTimer, type ActiveTimer } from "@/lib/queries/time";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { queryKeys } from "./query-keys";
import { useToday } from "./use-today";

export const TIMER_STALE_MS = 4 * 60 * 60 * 1000;

export function useActiveTimer() {
  const { me } = useIdentity();
  return useQuery({
    queryKey: queryKeys.timer(me?.id ?? "none"),
    queryFn: () => fetchActiveTimer(getBrowserSupabase(), me!.id),
    enabled: Boolean(me),
    refetchInterval: 15_000,
  });
}

export function useTimerActions() {
  const queryClient = useQueryClient();
  const { workspace, me } = useIdentity();
  const today = useToday();
  const actorId = me?.id ?? null;

  const invalidate = useCallback(async () => {
    if (!actorId) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.timer(actorId) }),
      queryClient.invalidateQueries({ queryKey: ["time-logs"] }),
    ]);
  }, [actorId, queryClient]);

  const start = useCallback(
    async (taskId: string): Promise<boolean> => {
      if (!actorId) {
        toast("Pick who you are first");
        return false;
      }
      try {
        await startTimer(getBrowserSupabase(), {
          workspaceId: workspace.id,
          userId: actorId,
          taskId,
          date: today,
        });
        await invalidate();
        return true;
      } catch (error) {
        toast.error(`Couldn't start the timer: ${error instanceof Error ? error.message : "unknown error"}`);
        return false;
      }
    },
    [actorId, invalidate, today, workspace.id],
  );

  const stop = useCallback(
    async (capMinutes?: number): Promise<ActiveTimer | null> => {
      if (!actorId) return null;
      try {
        const stopped = await stopTimer(getBrowserSupabase(), {
          workspaceId: workspace.id,
          userId: actorId,
          date: today,
          capMinutes,
        });
        await invalidate();
        if (stopped) {
          toast.success("Timer saved");
          if (Date.now() - Date.parse(stopped.startedAt) >= 60_000) showXp(2);
        }
        return stopped;
      } catch (error) {
        toast.error(`Couldn't stop the timer: ${error instanceof Error ? error.message : "unknown error"}`);
        return null;
      }
    },
    [actorId, invalidate, today, workspace.id],
  );

  return { start, stop };
}

/** Elapsed ms for a running timer; ticks once a second. */
export function useElapsed(startedAt: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);
  if (!startedAt) return 0;
  return Math.max(0, now - Date.parse(startedAt));
}
