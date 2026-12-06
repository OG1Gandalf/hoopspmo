"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useWorkspace } from "@/components/identity/identity-provider";
import { fetchWorkspaceMeta } from "@/lib/queries/meta";
import { fetchTaskCards } from "@/lib/queries/tasks";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard, WorkspaceMeta } from "@/lib/types";
import { queryKeys } from "./query-keys";

const EMPTY_META: WorkspaceMeta = { statuses: [], clients: [], projects: [], labels: [], cycles: [] };

export function useWorkspaceMeta(options?: { enabled?: boolean }) {
  const workspace = useWorkspace();
  const enabled = options?.enabled ?? true;
  const query = useQuery({
    queryKey: queryKeys.meta(workspace.id),
    queryFn: () => fetchWorkspaceMeta(getBrowserSupabase(), workspace.id),
    enabled,
  });
  return { meta: query.data ?? EMPTY_META, isLoading: enabled && query.isPending, error: query.error };
}

/** Live tasks whose project still exists (tasks of deleted projects are hidden). */
export function useTasks(options?: { enabled?: boolean }) {
  const workspace = useWorkspace();
  const enabled = options?.enabled ?? true;
  const { meta, isLoading: metaLoading } = useWorkspaceMeta({ enabled });
  const query = useQuery({
    queryKey: queryKeys.tasks(workspace.id),
    queryFn: () => fetchTaskCards(getBrowserSupabase(), workspace.id),
    enabled,
  });

  const tasks = useMemo<TaskCard[]>(() => {
    const live = new Set(meta.projects.map((p) => p.id));
    return (query.data ?? []).filter((t) => live.has(t.projectId));
  }, [query.data, meta.projects]);

  return { tasks, isLoading: enabled && (query.isPending || metaLoading), error: query.error };
}

/** Lookup maps used all over the board. */
export function useLookups() {
  const { meta } = useWorkspaceMeta();
  return useMemo(
    () => ({
      statusById: new Map(meta.statuses.map((s) => [s.id, s])),
      projectById: new Map(meta.projects.map((p) => [p.id, p])),
      clientById: new Map(meta.clients.map((c) => [c.id, c])),
      labelById: new Map(meta.labels.map((l) => [l.id, l])),
      cycleById: new Map(meta.cycles.map((c) => [c.id, c])),
    }),
    [meta],
  );
}
