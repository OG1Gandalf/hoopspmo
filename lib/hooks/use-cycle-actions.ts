"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { confettiBurst } from "@/lib/fun";
import { completeCycle, createCycle, patchCycle, type CompleteDest, type NewCycle } from "@/lib/queries/cycles";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Cycle, CycleReport, TaskCard, WorkflowStatus } from "@/lib/types";
import { queryKeys } from "./query-keys";

export function useCycleActions() {
  const queryClient = useQueryClient();
  const { workspace, me } = useIdentity();
  const actorId = me?.id ?? null;
  const metaKey = queryKeys.meta(workspace.id);
  const tasksKey = queryKeys.tasks(workspace.id);

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: metaKey }),
      queryClient.invalidateQueries({ queryKey: tasksKey }),
    ]);
  }, [metaKey, queryClient, tasksKey]);

  const addCycle = useCallback(
    async (input: Omit<NewCycle, "workspaceId">): Promise<string | null> => {
      try {
        const id = await createCycle(
          getBrowserSupabase(),
          { ...input, workspaceId: workspace.id },
          actorId,
        );
        await refresh();
        toast.success(`Created ${input.name}`);
        return id;
      } catch (error) {
        toast.error(`Couldn't create the cycle: ${error instanceof Error ? error.message : "unknown error"}`);
        return null;
      }
    },
    [actorId, refresh, workspace.id],
  );

  const startCycle = useCallback(
    async (cycle: Cycle): Promise<boolean> => {
      try {
        await patchCycle(getBrowserSupabase(), cycle.id, { status: "active" }, actorId);
        await refresh();
        toast.success(`Started ${cycle.name}`);
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Couldn't start the cycle");
        return false;
      }
    },
    [actorId, refresh],
  );

  const saveGoal = useCallback(
    async (cycle: Cycle, goal: string | null): Promise<boolean> => {
      try {
        await patchCycle(getBrowserSupabase(), cycle.id, { goal }, actorId);
        await refresh();
        return true;
      } catch (error) {
        toast.error(`Couldn't save the goal: ${error instanceof Error ? error.message : "unknown error"}`);
        return false;
      }
    },
    [actorId, refresh],
  );

  const finishCycle = useCallback(
    async (args: {
      cycle: Cycle;
      dest: CompleteDest;
      tasks: TaskCard[];
      statusById: Map<string, WorkflowStatus>;
    }): Promise<CycleReport | null> => {
      try {
        const { report } = await completeCycle(getBrowserSupabase(), {
          workspaceId: workspace.id,
          cycle: args.cycle,
          dest: args.dest,
          tasks: args.tasks,
          statusById: args.statusById,
          actorId,
          weekStartsOn: workspace.week_starts_on,
        });
        if (report.goalMet) {
          const { error } = await getBrowserSupabase().rpc("award_cycle_goal", { p_cycle: args.cycle.id });
          if (error) console.warn("award_cycle_goal failed (run the Phase 5 migration?)", error.message);
        }
        await refresh();
        void confettiBurst();
        return report;
      } catch (error) {
        toast.error(`Couldn't complete the cycle: ${error instanceof Error ? error.message : "unknown error"}`);
        return null;
      }
    },
    [actorId, refresh, workspace.id, workspace.week_starts_on],
  );

  return { addCycle, startCycle, saveGoal, finishCycle };
}
