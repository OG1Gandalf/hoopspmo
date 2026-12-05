import type { Supabase } from "@/lib/supabase/client";
import { unwrap } from "./errors";

export type Dependency = { taskId: string; blockedById: string };

/** "Task X is blocked by Y" links for the given tasks. */
export async function fetchDependencies(supabase: Supabase, taskIds: string[]): Promise<Dependency[]> {
  if (taskIds.length === 0) return [];
  const rows = unwrap(
    await supabase.from("task_dependencies").select("task_id, blocked_by_task_id").in("task_id", taskIds),
    "task dependencies",
  );
  return rows.map((r) => ({ taskId: r.task_id, blockedById: r.blocked_by_task_id }));
}
