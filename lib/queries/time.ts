import type { Supabase } from "@/lib/supabase/client";
import { unwrap } from "./errors";

export type ActiveTimer = {
  userId: string;
  taskId: string;
  startedAt: string;
};

export type TimeLog = {
  id: string;
  taskId: string;
  userId: string;
  date: string;
  minutes: number;
  note: string | null;
  source: "timer" | "manual";
  startedAt: string | null;
  endedAt: string | null;
};

export async function fetchActiveTimer(supabase: Supabase, userId: string): Promise<ActiveTimer | null> {
  const res = await supabase
    .from("active_timers")
    .select("user_id, task_id, started_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (res.error) throw new Error(res.error.message);
  if (!res.data) return null;
  return { userId: res.data.user_id, taskId: res.data.task_id, startedAt: res.data.started_at };
}

/** Every running timer in the workspace. */
export async function fetchActiveTimers(supabase: Supabase, workspaceId: string): Promise<ActiveTimer[]> {
  const rows = unwrap(
    await supabase.from("active_timers").select("user_id, task_id, started_at").eq("workspace_id", workspaceId),
    "active timers",
  );
  return rows.map((r) => ({ userId: r.user_id, taskId: r.task_id, startedAt: r.started_at }));
}

export async function fetchTimeLogs(
  supabase: Supabase,
  workspaceId: string,
  filters: { userId?: string; taskId?: string; start?: string; end?: string },
): Promise<TimeLog[]> {
  let q = supabase
    .from("time_logs")
    .select("id, task_id, user_id, date, minutes, note, source, started_at, ended_at")
    .eq("workspace_id", workspaceId)
    .order("date")
    .order("created_at");
  if (filters.userId) q = q.eq("user_id", filters.userId);
  if (filters.taskId) q = q.eq("task_id", filters.taskId);
  if (filters.start) q = q.gte("date", filters.start);
  if (filters.end) q = q.lte("date", filters.end);
  const rows = unwrap(await q, "time logs");
  return rows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    userId: r.user_id,
    date: r.date,
    minutes: r.minutes,
    note: r.note,
    source: r.source === "timer" ? "timer" : "manual",
    startedAt: r.started_at,
    endedAt: r.ended_at,
  }));
}

async function writeLog(
  supabase: Supabase,
  input: {
    workspaceId: string;
    userId: string;
    taskId: string;
    date: string;
    minutes: number;
    note?: string | null;
    source: "timer" | "manual";
    startedAt?: string | null;
    endedAt?: string | null;
  },
): Promise<void> {
  if (input.minutes < 1) return;
  const { error } = await supabase.from("time_logs").insert({
    workspace_id: input.workspaceId,
    user_id: input.userId,
    task_id: input.taskId,
    date: input.date,
    minutes: input.minutes,
    note: input.note ?? null,
    source: input.source,
    started_at: input.startedAt ?? null,
    ended_at: input.endedAt ?? null,
  });
  if (error) throw new Error(error.message);
}

/** Stops the current timer (if any) and writes a log when at least a minute has elapsed. */
export async function stopTimer(
  supabase: Supabase,
  input: { workspaceId: string; userId: string; date: string; capMinutes?: number },
): Promise<ActiveTimer | null> {
  const current = await fetchActiveTimer(supabase, input.userId);
  if (!current) return null;
  const ended = new Date();
  const elapsed = Math.round((ended.getTime() - Date.parse(current.startedAt)) / 60_000);
  const minutes = input.capMinutes !== undefined ? Math.min(elapsed, input.capMinutes) : elapsed;
  await writeLog(supabase, {
    workspaceId: input.workspaceId,
    userId: input.userId,
    taskId: current.taskId,
    date: input.date,
    minutes,
    source: "timer",
    startedAt: current.startedAt,
    endedAt: ended.toISOString(),
  });
  const { error } = await supabase.from("active_timers").delete().eq("user_id", input.userId);
  if (error) throw new Error(error.message);
  return current;
}

export async function startTimer(
  supabase: Supabase,
  input: { workspaceId: string; userId: string; taskId: string; date: string },
): Promise<ActiveTimer> {
  const current = await fetchActiveTimer(supabase, input.userId);
  if (current?.taskId === input.taskId) return current;
  if (current) await stopTimer(supabase, { workspaceId: input.workspaceId, userId: input.userId, date: input.date });
  const { error } = await supabase.from("active_timers").upsert({
    user_id: input.userId,
    workspace_id: input.workspaceId,
    task_id: input.taskId,
    started_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  const next = await fetchActiveTimer(supabase, input.userId);
  if (!next) throw new Error("Couldn't start the timer");
  return next;
}

/** Replace every log for this person/task/day with one manual entry (or none). */
export async function setTimesheetCell(
  supabase: Supabase,
  input: { workspaceId: string; userId: string; taskId: string; date: string; minutes: number },
): Promise<void> {
  const { error: delError } = await supabase
    .from("time_logs")
    .delete()
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId)
    .eq("task_id", input.taskId)
    .eq("date", input.date);
  if (delError) throw new Error(delError.message);
  await writeLog(supabase, { ...input, source: "manual" });
}

export async function addManualLog(
  supabase: Supabase,
  input: { workspaceId: string; userId: string; taskId: string; date: string; minutes: number; note?: string | null },
): Promise<void> {
  await writeLog(supabase, { ...input, source: "manual" });
}

export async function deleteTimeLog(supabase: Supabase, id: string): Promise<void> {
  const { error } = await supabase.from("time_logs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
