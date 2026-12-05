import type { Json } from "@/lib/supabase/database.types";
import type { Supabase } from "@/lib/supabase/client";
import { buildCycleReport, nameForRange, nextWeekAfter } from "@/lib/cycle";
import type { Cycle, CycleReport, CycleStatus, TaskCard, WorkflowStatus } from "@/lib/types";
import { unwrap } from "./errors";
import { patchTask } from "./tasks";

export type NewCycle = {
  workspaceId: string;
  name: string;
  goal: string | null;
  startDate: string;
  endDate: string;
  status?: CycleStatus;
};

export async function createCycle(supabase: Supabase, input: NewCycle, actorId: string | null): Promise<string> {
  const res = await supabase
    .from("cycles")
    .insert({
      workspace_id: input.workspaceId,
      name: input.name,
      goal: input.goal,
      start_date: input.startDate,
      end_date: input.endDate,
      status: input.status ?? "planned",
      updated_by: actorId,
    })
    .select("id")
    .single();
  if (res.error) throw new Error(res.error.message);
  return res.data.id;
}

export async function patchCycle(
  supabase: Supabase,
  cycleId: string,
  patch: { name?: string; goal?: string | null; status?: CycleStatus; completedAt?: string | null },
  actorId: string | null,
): Promise<void> {
  const { error } = await supabase
    .from("cycles")
    .update({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.goal !== undefined ? { goal: patch.goal } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.completedAt !== undefined ? { completed_at: patch.completedAt } : {}),
      ...(actorId ? { updated_by: actorId } : {}),
    })
    .eq("id", cycleId);
  if (error) {
    if (error.code === "23505") throw new Error("There's already an active cycle. Complete it before starting another.");
    throw new Error(error.message);
  }
}

export async function fetchLoggedMinutes(
  supabase: Supabase,
  workspaceId: string,
  start: string,
  end: string,
): Promise<Record<string, number>> {
  const res = await supabase
    .from("time_logs")
    .select("user_id, minutes")
    .eq("workspace_id", workspaceId)
    .gte("date", start)
    .lte("date", end);
  const rows = unwrap(res, "time logs");
  const byUser: Record<string, number> = {};
  for (const row of rows) byUser[row.user_id] = (byUser[row.user_id] ?? 0) + row.minutes;
  return byUser;
}

export async function fetchBlockedTaskIds(supabase: Supabase, taskIds: string[]): Promise<string[]> {
  if (taskIds.length === 0) return [];
  const res = await supabase.from("task_dependencies").select("task_id").in("task_id", taskIds);
  const rows = unwrap(res, "blockers");
  return [...new Set(rows.map((r) => r.task_id))];
}

async function saveCycleReport(
  supabase: Supabase,
  workspaceId: string,
  cycleId: string,
  report: CycleReport,
): Promise<void> {
  const res = await supabase.from("workspaces").select("settings").eq("id", workspaceId).single();
  if (res.error) throw new Error(res.error.message);
  const settings =
    res.data.settings && typeof res.data.settings === "object" && !Array.isArray(res.data.settings)
      ? (res.data.settings as Record<string, Json | undefined>)
      : {};
  const existing =
    settings.cycle_reports && typeof settings.cycle_reports === "object" && !Array.isArray(settings.cycle_reports)
      ? (settings.cycle_reports as Record<string, Json | undefined>)
      : {};
  const { error } = await supabase
    .from("workspaces")
    .update({
      settings: {
        ...settings,
        cycle_reports: { ...existing, [cycleId]: report as unknown as Json },
      },
    })
    .eq("id", workspaceId);
  if (error) throw new Error(error.message);
}

export type CompleteDest = "next" | "backlog";

export async function completeCycle(
  supabase: Supabase,
  args: {
    workspaceId: string;
    cycle: Cycle;
    dest: CompleteDest;
    tasks: TaskCard[];
    statusById: Map<string, WorkflowStatus>;
    actorId: string | null;
    weekStartsOn: number;
  },
): Promise<{ report: CycleReport; nextCycleId: string | null }> {
  const minutesByUser = await fetchLoggedMinutes(supabase, args.workspaceId, args.cycle.startDate, args.cycle.endDate);
  const report = buildCycleReport({
    tasks: args.tasks,
    statusById: args.statusById,
    minutesByUser,
    hasGoal: Boolean(args.cycle.goal),
  });

  const unfinished = args.tasks.filter((t) => args.statusById.get(t.statusId)?.category !== "done");
  let nextCycleId: string | null = null;
  if (args.dest === "next" && unfinished.length > 0) {
    nextCycleId = await ensureNextCycle(supabase, args);
  }
  for (const task of unfinished) {
    await patchTask(supabase, task.id, { cycleId: nextCycleId }, args.actorId);
  }

  await patchCycle(
    supabase,
    args.cycle.id,
    { status: "completed", completedAt: new Date().toISOString() },
    args.actorId,
  );
  await saveCycleReport(supabase, args.workspaceId, args.cycle.id, report);
  return { report, nextCycleId };
}

async function ensureNextCycle(
  supabase: Supabase,
  args: {
    workspaceId: string;
    cycle: Cycle;
    actorId: string | null;
    weekStartsOn: number;
  },
): Promise<string> {
  const existing = unwrap(
    await supabase
      .from("cycles")
      .select("id, start_date")
      .eq("workspace_id", args.workspaceId)
      .eq("status", "planned")
      .is("deleted_at", null)
      .gt("start_date", args.cycle.startDate)
      .order("start_date")
      .limit(1),
    "next cycle",
  );
  if (existing[0]) return existing[0].id;

  const range = nextWeekAfter(args.cycle.endDate, args.weekStartsOn);
  return createCycle(
    supabase,
    {
      workspaceId: args.workspaceId,
      name: nameForRange(range.start, range.end, args.weekStartsOn),
      goal: null,
      startDate: range.start,
      endDate: range.end,
      status: "planned",
    },
    args.actorId,
  );
}
