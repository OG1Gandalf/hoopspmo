import type { Supabase } from "@/lib/supabase/client";
import { reportsFromSettings } from "@/lib/cycle";
import type { StatusCategory, WorkspaceMeta, ProjectStatus, CycleStatus } from "@/lib/types";
import { unwrap } from "./errors";

/** Workflow columns, clients, projects, labels and cycles for a workspace. */
export async function fetchWorkspaceMeta(supabase: Supabase, workspaceId: string): Promise<WorkspaceMeta> {
  const [statuses, clients, projects, labels, cycles, workspace] = await Promise.all([
    supabase
      .from("board_columns")
      .select("id, project_id, name, emoji, color, position, category, wip_limit, shows_on_calendar")
      .eq("workspace_id", workspaceId)
      .eq("is_archived", false)
      .order("position"),
    supabase
      .from("clients")
      .select("id, name, logo_url, brand_color, contact_name, contact_phone, contact_email, instagram_handle, notes, is_archived")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("name"),
    supabase
      .from("projects")
      .select("id, client_id, name, key, description, color, emoji, status, start_date, end_date")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("name"),
    supabase.from("labels").select("id, name, color").eq("workspace_id", workspaceId).order("name"),
    supabase
      .from("cycles")
      .select("id, name, goal, start_date, end_date, status, completed_at")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("start_date", { ascending: false }),
    supabase.from("workspaces").select("settings").eq("id", workspaceId).maybeSingle(),
  ]);

  const settings =
    workspace.data?.settings && typeof workspace.data.settings === "object" && !Array.isArray(workspace.data.settings)
      ? (workspace.data.settings as Record<string, unknown>)
      : {};
  const reports = reportsFromSettings(settings);

  return {
    statuses: unwrap(statuses, "board columns").map((s) => ({
      id: s.id,
      projectId: s.project_id,
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      position: String(s.position),
      category: s.category as StatusCategory,
      wipLimit: s.wip_limit,
      showsOnCalendar: Boolean(s.shows_on_calendar),
    })),
    clients: unwrap(clients, "clients").map((c) => ({
      id: c.id,
      name: c.name,
      logoUrl: c.logo_url,
      brandColor: c.brand_color,
      contactName: c.contact_name,
      contactPhone: c.contact_phone,
      contactEmail: c.contact_email,
      instagramHandle: c.instagram_handle,
      notes: c.notes,
      isArchived: c.is_archived,
    })),
    projects: unwrap(projects, "projects").map((p) => ({
      id: p.id,
      clientId: p.client_id,
      name: p.name,
      key: p.key,
      description: p.description,
      color: p.color,
      emoji: p.emoji,
      status: p.status as ProjectStatus,
      startDate: p.start_date,
      endDate: p.end_date,
    })),
    labels: unwrap(labels, "labels"),
    cycles: unwrap(cycles, "cycles").map((c) => ({
      id: c.id,
      name: c.name,
      goal: c.goal,
      startDate: c.start_date,
      endDate: c.end_date,
      status: c.status as CycleStatus,
      completedAt: c.completed_at,
      report: reports[c.id] ?? null,
    })),
  };
}
