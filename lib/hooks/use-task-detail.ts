"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/identity/identity-provider";
import {
  fetchActivity, fetchAttachments, fetchComments, fetchSubtasks, fetchTaskExtras,
} from "@/lib/queries/task-details";
import { fetchTaskByKey, fetchTaskCard } from "@/lib/queries/tasks";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard } from "@/lib/types";
import { queryKeys } from "./query-keys";

/** One task with its description, looked up by key (VEGA-12). */
export function useTaskDetail(key: string | null) {
  const workspace = useWorkspace();
  return useQuery({
    queryKey: queryKeys.taskDetail(workspace.id, key ?? ""),
    queryFn: () => fetchTaskByKey(getBrowserSupabase(), workspace.id, key ?? ""),
    enabled: key !== null,
  });
}

export function useSubtasks(taskId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.subtasks(taskId ?? ""),
    queryFn: () => fetchSubtasks(getBrowserSupabase(), taskId ?? ""),
    enabled: Boolean(taskId),
  });
}

export function useComments(taskId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.comments(taskId ?? ""),
    queryFn: () => fetchComments(getBrowserSupabase(), taskId ?? ""),
    enabled: Boolean(taskId),
  });
}

export function useAttachments(taskId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.attachments(taskId ?? ""),
    queryFn: () => fetchAttachments(getBrowserSupabase(), taskId ?? ""),
    enabled: Boolean(taskId),
  });
}

export function useActivity(taskId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.activity(taskId ?? ""),
    queryFn: () => fetchActivity(getBrowserSupabase(), taskId ?? ""),
    enabled: Boolean(taskId),
  });
}

export function useTaskExtras(taskId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.extras(taskId ?? ""),
    queryFn: () => fetchTaskExtras(getBrowserSupabase(), taskId ?? ""),
    enabled: Boolean(taskId),
  });
}

/**
 * After changing a child row (subtask, comment, label, attachment…) re-read the task card
 * so board counters stay right, and refresh the activity feed.
 */
export function useRefreshTask() {
  const queryClient = useQueryClient();
  const workspace = useWorkspace();
  return useCallback(
    async (taskId: string, invalidate: ReadonlyArray<readonly unknown[]> = []) => {
      for (const key of invalidate) void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: queryKeys.activity(taskId) });
      try {
        const card = await fetchTaskCard(getBrowserSupabase(), taskId);
        if (card) {
          queryClient.setQueryData<TaskCard[]>(queryKeys.tasks(workspace.id), (old) =>
            old?.map((t) => (t.id === card.id ? card : t)),
          );
        }
      } catch {
        toast.error("Couldn't refresh the task. Reload if something looks off.");
      }
    },
    [queryClient, workspace.id],
  );
}
