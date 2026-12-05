import type { Json } from "@/lib/supabase/database.types";
import type { Supabase } from "@/lib/supabase/client";
import { unwrap } from "./errors";

export type WorkspaceActivity = {
  id: string;
  actorId: string | null;
  entityType: string;
  entityId: string | null;
  taskId: string | null;
  action: string;
  changes: Json | null;
  createdAt: string;
  /** For logged_time entries, the minutes of that log (null if the log was since removed). */
  minutes: number | null;
};

export type ActivityQuery = {
  actorId?: string | null;
  actions?: string[] | null;
  /** ISO timestamps (inclusive / exclusive). */
  from?: string | null;
  to?: string | null;
  /** Restrict to these tasks, plus entries about these entity ids (projects, clients). */
  scope?: { taskIds: string[]; entityIds: string[] } | null;
};

export const ACTIVITY_PAGE = 60;

export async function fetchWorkspaceActivity(
  supabase: Supabase,
  workspaceId: string,
  query: ActivityQuery,
  before: string | null,
  limit = ACTIVITY_PAGE,
): Promise<WorkspaceActivity[]> {
  let q = supabase
    .from("activity_log")
    .select("id, actor_id, entity_type, entity_id, task_id, action, changes, created_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (before) q = q.lt("created_at", before);
  if (query.actorId) q = q.eq("actor_id", query.actorId);
  if (query.actions && query.actions.length > 0) q = q.in("action", query.actions);
  if (query.from) q = q.gte("created_at", query.from);
  if (query.to) q = q.lt("created_at", query.to);
  if (query.scope) {
    const parts: string[] = [];
    if (query.scope.taskIds.length > 0) parts.push(`task_id.in.(${query.scope.taskIds.join(",")})`);
    if (query.scope.entityIds.length > 0) parts.push(`entity_id.in.(${query.scope.entityIds.join(",")})`);
    if (parts.length === 0) return [];
    q = q.or(parts.join(","));
  }
  const rows = unwrap(await q, "activity");

  const logIds = rows.filter((r) => r.entity_type === "time_log" && r.entity_id).map((r) => r.entity_id as string);
  const minutesById = new Map<string, number>();
  if (logIds.length > 0) {
    const logs = unwrap(await supabase.from("time_logs").select("id, minutes").in("id", logIds), "time logs");
    for (const log of logs) minutesById.set(log.id, log.minutes);
  }

  return rows.map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    entityType: r.entity_type,
    entityId: r.entity_id,
    taskId: r.task_id,
    action: r.action,
    changes: r.changes,
    createdAt: r.created_at,
    minutes: r.entity_id ? (minutesById.get(r.entity_id) ?? null) : null,
  }));
}

export type NameIndex = {
  tasks: Map<string, { key: string; title: string; projectId: string; deleted: boolean }>;
  projects: Map<string, { key: string; name: string; clientId: string | null; deleted: boolean }>;
  clients: Map<string, { name: string; deleted: boolean }>;
  cycles: Map<string, { name: string }>;
};

/** Names for everything the log can mention, including soft-deleted rows. */
export async function fetchNameIndex(supabase: Supabase, workspaceId: string): Promise<NameIndex> {
  const [tasks, projects, clients, cycles] = await Promise.all([
    supabase.from("tasks").select("id, number, title, project_id, deleted_at").eq("workspace_id", workspaceId),
    supabase.from("projects").select("id, key, name, client_id, deleted_at").eq("workspace_id", workspaceId),
    supabase.from("clients").select("id, name, deleted_at").eq("workspace_id", workspaceId),
    supabase.from("cycles").select("id, name").eq("workspace_id", workspaceId),
  ]);
  const projectRows = unwrap(projects, "projects");
  const projectMap = new Map(
    projectRows.map((p) => [p.id, { key: p.key, name: p.name, clientId: p.client_id, deleted: p.deleted_at !== null }]),
  );
  return {
    tasks: new Map(
      unwrap(tasks, "tasks").map((t) => [
        t.id,
        {
          key: `${projectMap.get(t.project_id)?.key ?? "TASK"}-${t.number}`,
          title: t.title,
          projectId: t.project_id,
          deleted: t.deleted_at !== null,
        },
      ]),
    ),
    projects: projectMap,
    clients: new Map(unwrap(clients, "clients").map((c) => [c.id, { name: c.name, deleted: c.deleted_at !== null }])),
    cycles: new Map(unwrap(cycles, "cycles").map((c) => [c.id, { name: c.name }])),
  };
}
