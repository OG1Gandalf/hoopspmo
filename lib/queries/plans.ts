import type { Supabase } from "@/lib/supabase/client";
import { unwrap } from "./errors";

const WS = "00000000-0000-0000-0000-000000000000";

export type PlanItem = {
  id: string;
  planId: string;
  taskId: string | null;
  customTitle: string | null;
  startTime: string | null;
  endTime: string | null;
  position: number;
  isDone: boolean;
};

export type DailyPlan = {
  id: string;
  userId: string;
  date: string;
  notes: string | null;
  items: PlanItem[];
};

function toItem(row: {
  id: string;
  daily_plan_id: string;
  task_id: string | null;
  custom_title: string | null;
  start_time: string | null;
  end_time: string | null;
  position: number;
  is_done: boolean;
}): PlanItem {
  return {
    id: row.id,
    planId: row.daily_plan_id,
    taskId: row.task_id,
    customTitle: row.custom_title,
    startTime: row.start_time,
    endTime: row.end_time,
    position: row.position,
    isDone: row.is_done,
  };
}

export async function fetchDailyPlan(
  supabase: Supabase,
  workspaceId: string,
  userId: string,
  date: string,
): Promise<DailyPlan | null> {
  const plan = await supabase
    .from("daily_plans")
    .select("id, user_id, date, notes")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("date", date)
    .maybeSingle();
  if (plan.error) throw new Error(plan.error.message);
  if (!plan.data) return null;

  const items = await supabase
    .from("daily_plan_items")
    .select("id, daily_plan_id, task_id, custom_title, start_time, end_time, position, is_done")
    .eq("daily_plan_id", plan.data.id)
    .order("position");
  return {
    id: plan.data.id,
    userId: plan.data.user_id,
    date: plan.data.date,
    notes: plan.data.notes,
    items: unwrap(items, "plan items").map(toItem),
  };
}

/** Everyone's plans (with items) between two dates, inclusive. */
export async function fetchPlansInRange(
  supabase: Supabase,
  workspaceId: string,
  start: string,
  end: string,
): Promise<DailyPlan[]> {
  const plans = unwrap(
    await supabase
      .from("daily_plans")
      .select("id, user_id, date, notes")
      .eq("workspace_id", workspaceId)
      .gte("date", start)
      .lte("date", end),
    "daily plans",
  );
  if (plans.length === 0) return [];
  const items = unwrap(
    await supabase
      .from("daily_plan_items")
      .select("id, daily_plan_id, task_id, custom_title, start_time, end_time, position, is_done")
      .in("daily_plan_id", plans.map((p) => p.id))
      .order("position"),
    "plan items",
  ).map(toItem);
  return plans.map((p) => ({
    id: p.id,
    userId: p.user_id,
    date: p.date,
    notes: p.notes,
    items: items.filter((i) => i.planId === p.id),
  }));
}

export async function ensureDailyPlan(
  supabase: Supabase,
  workspaceId: string,
  userId: string,
  date: string,
): Promise<string> {
  const existing = await fetchDailyPlan(supabase, workspaceId, userId, date);
  if (existing) return existing.id;
  const res = await supabase
    .from("daily_plans")
    .insert({ workspace_id: workspaceId, user_id: userId, date })
    .select("id")
    .single();
  if (res.error) {
    // Unique race: someone else inserted; load it.
    const again = await fetchDailyPlan(supabase, workspaceId, userId, date);
    if (again) return again.id;
    throw new Error(res.error.message);
  }
  return res.data.id;
}

export async function addPlanItem(
  supabase: Supabase,
  input: {
    planId: string;
    taskId?: string | null;
    customTitle?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    position: number;
  },
): Promise<string> {
  const res = await supabase
    .from("daily_plan_items")
    .insert({
      workspace_id: WS,
      daily_plan_id: input.planId,
      task_id: input.taskId ?? null,
      custom_title: input.customTitle ?? null,
      start_time: input.startTime ?? null,
      end_time: input.endTime ?? null,
      position: input.position,
    })
    .select("id")
    .single();
  if (res.error) throw new Error(res.error.message);
  return res.data.id;
}

export async function patchPlanItem(
  supabase: Supabase,
  itemId: string,
  patch: Partial<Pick<PlanItem, "customTitle" | "startTime" | "endTime" | "position" | "isDone" | "taskId">>,
): Promise<void> {
  const { error } = await supabase
    .from("daily_plan_items")
    .update({
      ...(patch.customTitle !== undefined ? { custom_title: patch.customTitle } : {}),
      ...(patch.startTime !== undefined ? { start_time: patch.startTime } : {}),
      ...(patch.endTime !== undefined ? { end_time: patch.endTime } : {}),
      ...(patch.position !== undefined ? { position: patch.position } : {}),
      ...(patch.isDone !== undefined ? { is_done: patch.isDone } : {}),
      ...(patch.taskId !== undefined ? { task_id: patch.taskId } : {}),
    })
    .eq("id", itemId);
  if (error) throw new Error(error.message);
}

export async function deletePlanItem(supabase: Supabase, itemId: string): Promise<void> {
  const { error } = await supabase.from("daily_plan_items").delete().eq("id", itemId);
  if (error) throw new Error(error.message);
}

export async function reorderPlanItems(supabase: Supabase, orderedIds: string[]): Promise<void> {
  await Promise.all(orderedIds.map((id, position) => patchPlanItem(supabase, id, { position })));
}
