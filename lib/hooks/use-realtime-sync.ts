"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { useEffect, useRef } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { flashTask } from "@/lib/flash-store";
import { fetchTaskCard } from "@/lib/queries/tasks";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard } from "@/lib/types";
import { queryKeys } from "./query-keys";

type Change = RealtimePostgresChangesPayload<Record<string, unknown>>;

const asString = (value: unknown): string | null => (typeof value === "string" ? value : null);

/**
 * Keeps the task cache live: when a teammate changes a task, its subtasks or its comments,
 * we re-fetch just that card and animate it on everyone's screen.
 * Mounted once in the app shell so every screen stays in sync.
 */
export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const { workspace, me } = useIdentity();
  const meId = useRef<string | null>(me?.id ?? null);

  useEffect(() => {
    meId.current = me?.id ?? null;
  }, [me?.id]);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    const tasksKey = queryKeys.tasks(workspace.id);
    const timers = new Map<string, number>();

    const upsertCard = (card: TaskCard) =>
      queryClient.setQueryData<TaskCard[]>(tasksKey, (old) => {
        if (!old) return old;
        return old.some((t) => t.id === card.id) ? old.map((t) => (t.id === card.id ? card : t)) : [...old, card];
      });
    const removeCard = (taskId: string) =>
      queryClient.setQueryData<TaskCard[]>(tasksKey, (old) => old?.filter((t) => t.id !== taskId));

    /** Re-fetch one task shortly after the last event for it (coalesces bursts). */
    const refreshTask = (taskId: string, flash: boolean) => {
      window.clearTimeout(timers.get(taskId));
      timers.set(
        taskId,
        window.setTimeout(async () => {
          timers.delete(taskId);
          try {
            const card = await fetchTaskCard(supabase, taskId);
            if (!card) removeCard(taskId);
            else {
              upsertCard(card);
              if (flash) flashTask(taskId);
            }
          } catch {
            // The next focus/refetch will catch up.
          }
          void queryClient.invalidateQueries({ queryKey: queryKeys.activity(taskId) });
          void queryClient.invalidateQueries({ queryKey: ["task-detail"] });
        }, 80),
      );
    };

    const channel = supabase
      .channel(`workspace:${workspace.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `workspace_id=eq.${workspace.id}` },
        (change: Change) => {
          const row = change.eventType === "DELETE" ? change.old : change.new;
          const taskId = asString(row.id);
          if (!taskId) return;
          if (change.eventType === "DELETE" || asString(row.deleted_at)) {
            removeCard(taskId);
            return;
          }
          const byMe = asString(row.updated_by) === meId.current;
          refreshTask(taskId, !byMe);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subtasks", filter: `workspace_id=eq.${workspace.id}` },
        (change: Change) => {
          const row = change.eventType === "DELETE" ? change.old : change.new;
          const taskId = asString(row.task_id);
          if (!taskId) return;
          void queryClient.invalidateQueries({ queryKey: queryKeys.subtasks(taskId) });
          refreshTask(taskId, false);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "comments", filter: `workspace_id=eq.${workspace.id}` },
        (change: Change) => {
          const row = change.eventType === "DELETE" ? change.old : change.new;
          const taskId = asString(row.task_id);
          if (!taskId) return;
          void queryClient.invalidateQueries({ queryKey: queryKeys.comments(taskId) });
          refreshTask(taskId, false);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "standups", filter: `workspace_id=eq.${workspace.id}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["standups"] });
          void queryClient.invalidateQueries({ queryKey: ["standup-history"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "active_timers", filter: `workspace_id=eq.${workspace.id}` },
        (change: Change) => {
          const row = change.eventType === "DELETE" ? change.old : change.new;
          const userId = asString(row.user_id);
          if (userId) void queryClient.invalidateQueries({ queryKey: queryKeys.timer(userId) });
          else void queryClient.invalidateQueries({ queryKey: ["timer"] });
          void queryClient.invalidateQueries({ queryKey: ["time-logs"] });
        },
      )
      .subscribe();

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      void supabase.removeChannel(channel);
    };
  }, [queryClient, workspace.id]);
}
