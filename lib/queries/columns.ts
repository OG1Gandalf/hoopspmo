import type { StatusCategory } from "@/lib/types";
import type { Supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";
import { draftsToPayload, type ColumnDraft } from "@/lib/board/column-draft";

export type ColumnTemplate = {
  id: string;
  name: string;
  description: string | null;
  emoji: string | null;
  columns: Array<{
    name: string;
    emoji?: string | null;
    color?: string;
    category?: string;
    wip_limit?: number | null;
    shows_on_calendar?: boolean;
  }>;
  isBuiltin: boolean;
  isDefault: boolean;
  createdBy: string | null;
};

export type ProjectAdmin = {
  userId: string;
  addedBy: string | null;
  createdAt: string;
};

export async function fetchColumnTemplates(supabase: Supabase, workspaceId: string): Promise<ColumnTemplate[]> {
  const { data, error } = await supabase
    .from("column_templates")
    .select("id, name, description, emoji, columns, is_builtin, is_default, created_by")
    .eq("workspace_id", workspaceId)
    .order("is_builtin", { ascending: false })
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    emoji: row.emoji,
    columns: Array.isArray(row.columns) ? (row.columns as ColumnTemplate["columns"]) : [],
    isBuiltin: row.is_builtin,
    isDefault: row.is_default,
    createdBy: row.created_by,
  }));
}

export async function fetchProjectAdmins(supabase: Supabase, projectId: string): Promise<ProjectAdmin[]> {
  const { data, error } = await supabase
    .from("project_admins")
    .select("user_id, added_by, created_at")
    .eq("project_id", projectId)
    .order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    addedBy: row.added_by,
    createdAt: row.created_at,
  }));
}

export async function canEditProjectColumns(supabase: Supabase, projectId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("can_edit_columns", { p_project: projectId });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export type CreateProjectWithColumnsInput = {
  name: string;
  key: string;
  clientId: string | null;
  color: string;
  description: string;
  startDate: string;
  endDate: string;
  emoji: string;
  columns: ColumnDraft[];
  saveTemplateName?: string | null;
};

export async function createProjectWithColumns(
  supabase: Supabase,
  workspaceId: string,
  input: CreateProjectWithColumnsInput,
): Promise<{ projectId: string; key: string }> {
  const { data, error } = await supabase.rpc("create_project_with_columns", {
    p_workspace_id: workspaceId,
    p_name: input.name,
    p_key: input.key,
    p_client_id: input.clientId,
    p_color: input.color,
    p_description: input.description,
    p_start_date: input.startDate.trim() === "" ? null : input.startDate,
    p_end_date: input.endDate.trim() === "" ? null : input.endDate,
    p_emoji: input.emoji,
    p_columns: draftsToPayload(input.columns) as unknown as Json,
    p_save_template_name: input.saveTemplateName?.trim() || null,
  });
  if (error) throw new Error(error.message);
  const payload = data as { ok?: boolean; error?: string; project_id?: string; key?: string } | null;
  if (!payload?.ok || !payload.project_id) {
    if (payload?.error === "duplicate_key") throw new Error(`The key ${input.key.toUpperCase()} is already used. Pick a different one.`);
    if (payload?.error === "forbidden") throw new Error("Only workspace owners can create projects.");
    throw new Error(payload?.error ?? "Couldn't create the project");
  }
  return { projectId: payload.project_id, key: payload.key ?? input.key };
}

export async function saveProjectColumns(
  supabase: Supabase,
  workspaceId: string,
  projectId: string,
  drafts: ColumnDraft[],
  removedIds: string[],
  moveTargets: Record<string, string>,
) {
  for (const id of removedIds) {
    const target = moveTargets[id];
    if (target) {
      const { data, error } = await supabase.rpc("delete_column_and_move_tasks", {
        p_column_id: id,
        p_target_column_id: target,
      });
      if (error) throw new Error(error.message);
      const payload = data as { ok?: boolean; error?: string } | null;
      if (!payload?.ok) throw new Error(payload?.error ?? "Couldn't delete column");
    } else {
      const { error } = await supabase.from("board_columns").delete().eq("id", id).eq("project_id", projectId);
      if (error) throw new Error(error.message);
    }
  }

  for (const draft of drafts) {
    const row = {
      name: draft.name.trim(),
      emoji: draft.emoji || null,
      color: draft.color,
      category: draft.category,
      position: draft.position,
      wip_limit: draft.wipEnabled ? draft.wipLimit : null,
      shows_on_calendar: draft.showsOnCalendar,
    };
    if (draft.id) {
      const { error } = await supabase.from("board_columns").update(row).eq("id", draft.id).eq("project_id", projectId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("board_columns").insert({
        workspace_id: workspaceId,
        project_id: projectId,
        ...row,
      });
      if (error) throw new Error(error.message);
    }
  }
}

export async function addProjectAdmin(supabase: Supabase, projectId: string, userId: string, addedBy: string | null) {
  const { error } = await supabase.from("project_admins").insert({
    project_id: projectId,
    user_id: userId,
    added_by: addedBy,
  });
  if (error) throw new Error(error.message);
}

export async function removeProjectAdmin(supabase: Supabase, projectId: string, userId: string) {
  const { count, error: countError } = await supabase
    .from("project_admins")
    .select("user_id", { count: "exact", head: true })
    .eq("project_id", projectId);
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) <= 1) throw new Error("A project always needs at least one Project Admin.");
  const { error } = await supabase.from("project_admins").delete().eq("project_id", projectId).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function saveColumnTemplate(
  supabase: Supabase,
  workspaceId: string,
  input: { name: string; description?: string; emoji?: string; columns: ColumnDraft[]; createdBy: string | null },
) {
  const { error } = await supabase.from("column_templates").insert({
    workspace_id: workspaceId,
    name: input.name.trim(),
    description: input.description ?? null,
    emoji: input.emoji ?? null,
    columns: draftsToPayload(input.columns) as unknown as Json,
    is_builtin: false,
    is_default: false,
    created_by: input.createdBy,
  });
  if (error) throw new Error(error.message);
}

export async function updateColumnTemplate(
  supabase: Supabase,
  templateId: string,
  input: { name: string; description?: string; emoji?: string; columns: ColumnDraft[] },
) {
  const { error } = await supabase
    .from("column_templates")
    .update({
      name: input.name.trim(),
      description: input.description ?? null,
      emoji: input.emoji ?? null,
      columns: draftsToPayload(input.columns) as unknown as Json,
    })
    .eq("id", templateId);
  if (error) throw new Error(error.message);
}

export async function setDefaultColumnTemplate(supabase: Supabase, workspaceId: string, templateId: string) {
  await supabase.from("column_templates").update({ is_default: false }).eq("workspace_id", workspaceId).eq("is_default", true);
  const { error } = await supabase
    .from("column_templates")
    .update({ is_default: true })
    .eq("workspace_id", workspaceId)
    .eq("id", templateId);
  if (error) throw new Error(error.message);
}

export async function deleteColumnTemplate(supabase: Supabase, templateId: string) {
  const { error } = await supabase.from("column_templates").delete().eq("id", templateId).eq("is_builtin", false);
  if (error) throw new Error(error.message);
}

export async function setOnlyOwnersEditColumns(supabase: Supabase, workspaceId: string, value: boolean, currentSettings: Record<string, unknown>) {
  const { error } = await supabase
    .from("workspaces")
    .update({ settings: { ...currentSettings, only_owners_edit_columns: value } as unknown as Json })
    .eq("id", workspaceId);
  if (error) throw new Error(error.message);
}

export function categoryLabel(category: StatusCategory): string {
  switch (category) {
    case "todo":
      return "To Do";
    case "in_progress":
      return "In Progress";
    case "review":
      return "Review";
    case "done":
      return "Done";
  }
}
