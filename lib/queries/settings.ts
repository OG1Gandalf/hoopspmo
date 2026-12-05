import type { StatusCategory } from "@/lib/types";
import type { Json } from "@/lib/supabase/database.types";
import type { Supabase } from "@/lib/supabase/client";
import { unwrap } from "./errors";

export async function patchWorkspace(
  supabase: Supabase,
  workspaceId: string,
  patch: {
    name?: string;
    timezone?: string;
    week_starts_on?: number;
    settings?: Record<string, unknown>;
  },
) {
  const row: {
    name?: string;
    timezone?: string;
    week_starts_on?: number;
    settings?: Json;
  } = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.timezone !== undefined) row.timezone = patch.timezone;
  if (patch.week_starts_on !== undefined) row.week_starts_on = patch.week_starts_on;
  if (patch.settings !== undefined) row.settings = patch.settings as unknown as Json;
  const { error } = await supabase.from("workspaces").update(row).eq("id", workspaceId);
  if (error) throw new Error(error.message);
}

export type StatusInput = {
  name: string;
  color: string;
  category: StatusCategory;
  position: number;
  wipLimit: number | null;
};

export async function createStatus(supabase: Supabase, workspaceId: string, input: StatusInput) {
  const { data, error } = await supabase
    .from("workflow_statuses")
    .insert({
      workspace_id: workspaceId,
      name: input.name,
      color: input.color,
      category: input.category,
      position: input.position,
      wip_limit: input.wipLimit,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function updateStatus(
  supabase: Supabase,
  id: string,
  patch: Partial<{ name: string; color: string; category: StatusCategory; position: number; wipLimit: number | null }>,
) {
  const { error } = await supabase
    .from("workflow_statuses")
    .update({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.position !== undefined ? { position: patch.position } : {}),
      ...(patch.wipLimit !== undefined ? { wip_limit: patch.wipLimit } : {}),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function reorderStatuses(supabase: Supabase, orderedIds: string[]) {
  await Promise.all(orderedIds.map((id, position) => updateStatus(supabase, id, { position })));
}

export async function deleteStatus(supabase: Supabase, id: string) {
  const used = await supabase.from("tasks").select("id", { count: "exact", head: true }).eq("status_id", id).is("deleted_at", null);
  if (used.error) throw new Error(used.error.message);
  if ((used.count ?? 0) > 0) throw new Error("That column still has tasks. Move them first.");
  const { error } = await supabase.from("workflow_statuses").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updateLabel(supabase: Supabase, id: string, patch: { name?: string; color?: string }) {
  const { error } = await supabase.from("labels").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteLabel(supabase: Supabase, id: string) {
  const { error: clear } = await supabase.from("task_labels").delete().eq("label_id", id);
  if (clear) throw new Error(clear.message);
  const { error } = await supabase.from("labels").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export type TrashItem = {
  kind: "task" | "project" | "client";
  id: string;
  label: string;
  deletedAt: string;
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** Soft-deleted tasks, projects and clients from the last 30 days. */
export async function fetchTrash(supabase: Supabase, workspaceId: string): Promise<TrashItem[]> {
  const since = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();
  const [tasks, projects, clients] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, number, title, project_id, deleted_at")
      .eq("workspace_id", workspaceId)
      .not("deleted_at", "is", null)
      .gte("deleted_at", since),
    supabase
      .from("projects")
      .select("id, key, name, deleted_at")
      .eq("workspace_id", workspaceId)
      .not("deleted_at", "is", null)
      .gte("deleted_at", since),
    supabase
      .from("clients")
      .select("id, name, deleted_at")
      .eq("workspace_id", workspaceId)
      .not("deleted_at", "is", null)
      .gte("deleted_at", since),
  ]);
  const projectKeys = new Map(unwrap(projects, "projects").map((p) => [p.id, p.key]));
  // Also need live project keys for deleted tasks.
  const liveProjects = unwrap(
    await supabase.from("projects").select("id, key").eq("workspace_id", workspaceId),
    "projects",
  );
  for (const p of liveProjects) projectKeys.set(p.id, p.key);

  const items: TrashItem[] = [
    ...unwrap(tasks, "tasks").map((t) => ({
      kind: "task" as const,
      id: t.id,
      label: `${projectKeys.get(t.project_id) ?? "TASK"}-${t.number} ${t.title}`,
      deletedAt: t.deleted_at!,
    })),
    ...unwrap(projects, "projects").map((p) => ({
      kind: "project" as const,
      id: p.id,
      label: `${p.key} · ${p.name}`,
      deletedAt: p.deleted_at!,
    })),
    ...unwrap(clients, "clients").map((c) => ({
      kind: "client" as const,
      id: c.id,
      label: c.name,
      deletedAt: c.deleted_at!,
    })),
  ];
  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function restoreTrashItem(supabase: Supabase, item: TrashItem) {
  const table = item.kind === "task" ? "tasks" : item.kind === "project" ? "projects" : "clients";
  const { error } = await supabase.from(table).update({ deleted_at: null }).eq("id", item.id);
  if (error) throw new Error(error.message);
}

/** Full workspace dump for export. */
export async function exportWorkspaceData(supabase: Supabase, workspaceId: string) {
  const tables = [
    "workspaces",
    "profiles",
    "workspace_members",
    "clients",
    "projects",
    "workflow_statuses",
    "labels",
    "cycles",
    "tasks",
    "subtasks",
    "comments",
    "attachments",
    "task_labels",
    "task_dependencies",
    "task_watchers",
    "time_logs",
    "standups",
    "daily_plans",
    "daily_plan_items",
    "activity_log",
    "notifications",
  ] as const;
  const out: Record<string, unknown[]> = {};
  for (const table of tables) {
    if (table === "workspaces") {
      out[table] = unwrap(await supabase.from(table).select("*").eq("id", workspaceId), table);
    } else if (table === "profiles") {
      const members = unwrap(
        await supabase.from("workspace_members").select("user_id").eq("workspace_id", workspaceId),
        "members",
      );
      out[table] = members.length
        ? unwrap(await supabase.from(table).select("*").in("id", members.map((m) => m.user_id)), table)
        : [];
    } else {
      out[table] = unwrap(await supabase.from(table).select("*").eq("workspace_id", workspaceId), table);
    }
  }
  return out;
}
