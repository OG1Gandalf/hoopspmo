"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { fetchDependencies } from "@/lib/queries/reports";
import { fetchTimeLogs } from "@/lib/queries/time";
import { buildReport, type ReportFilters } from "@/lib/reports";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { queryKeys } from "./query-keys";
import { useToday } from "./use-today";
import { useLookups, useTasks, useWorkspaceMeta } from "./use-workspace-data";

export function useReport(filters: ReportFilters) {
  const { workspace, team } = useIdentity();
  const today = useToday();
  const { tasks, isLoading } = useTasks();
  const { meta } = useWorkspaceMeta();
  const { statusById } = useLookups();

  const logsQuery = useQuery({
    queryKey: queryKeys.timeLogs(workspace.id, filters.start, filters.end),
    queryFn: () => fetchTimeLogs(getBrowserSupabase(), workspace.id, { start: filters.start, end: filters.end }),
  });

  const openIds = useMemo(
    () => tasks.filter((t) => statusById.get(t.statusId)?.category !== "done").map((t) => t.id).sort(),
    [tasks, statusById],
  );
  const depsQuery = useQuery({
    queryKey: ["dependencies", workspace.id, openIds.join(",")],
    queryFn: () => fetchDependencies(getBrowserSupabase(), openIds),
    enabled: openIds.length > 0,
  });

  const { start, end, clientId, projectId, personId } = filters;
  const report = useMemo(() => {
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    const blockedIds = new Set(
      (depsQuery.data ?? [])
        .filter((d) => {
          const blocker = taskById.get(d.blockedById);
          return blocker && statusById.get(blocker.statusId)?.category !== "done";
        })
        .map((d) => d.taskId),
    );
    return buildReport({
      filters: { start, end, clientId, projectId, personId },
      today,
      timezone: workspace.timezone,
      weekStartsOn: workspace.week_starts_on,
      tasks,
      logs: logsQuery.data ?? [],
      team,
      projects: meta.projects,
      clients: meta.clients,
      cycles: meta.cycles,
      statusById,
      blockedIds,
    });
  }, [start, end, clientId, projectId, personId, today, workspace.timezone, workspace.week_starts_on, tasks, logsQuery.data, team, meta, statusById, depsQuery.data]);

  return { report, isLoading: isLoading || logsQuery.isPending };
}
