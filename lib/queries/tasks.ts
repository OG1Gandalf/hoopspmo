import type { Json, TablesInsert, TablesUpdate } from "@/lib/supabase/database.types";
import type { Supabase } from "@/lib/supabase/client";
import type { Platform, TaskCard, TaskPriority, TaskType } from "@/lib/types";
import { unwrap } from "./errors";

const CARD_COLUMNS =
  "id, project_id, number, title, type, status_id, priority, assignee_id, reporter_id, cycle_id, board_rank, backlog_rank, due_date, publish_date, platform, estimate_minutes, story_points, parent_task_id, completed_at, created_at, project:projects(key), task_labels(label_id), subtasks(is_done), comments(deleted_at), attachments(id)";

type CardRow = {
  id: string;
  project_id: string;
  number: number;
  title: string;
  type: string;
  status_id: string;
  priority: string;
  assignee_id: string | null;
  reporter_id: string | null;
  cycle_id: string | null;
  board_rank: string | null;
  backlog_rank: string | null;
  due_date: string | null;
  publish_date: string | null;
  platform: string | null;
  estimate_minutes: number | null;
  story_points: number | null;
  parent_task_id: string | null;
  completed_at: string | null;
  created_at: string;
  project: { key: string } | null;
  task_labels: { label_id: string }[];
  subtasks: { is_done: boolean }[];
  comments: { deleted_at: string | null }[];
  attachments: { id: string }[];
};

function toCard(row: CardRow): TaskCard {
  return {
    id: row.id,
    projectId: row.project_id,
    number: row.number,
    key: `${row.project?.key ?? "?"}-${row.number}`,
    title: row.title,
    type: row.type as TaskType,
    statusId: row.status_id,
    priority: row.priority as TaskPriority,
    assigneeId: row.assignee_id,
    reporterId: row.reporter_id,
    cycleId: row.cycle_id,
    boardRank: row.board_rank,
    backlogRank: row.backlog_rank,
    dueDate: row.due_date,
    publishDate: row.publish_date,
    platform: row.platform as Platform | null,
    estimateMinutes: row.estimate_minutes,
    storyPoints: row.story_points,
    parentTaskId: row.parent_task_id,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    labelIds: row.task_labels.map((l) => l.label_id),
    subtasksTotal: row.subtasks.length,
    subtasksDone: row.subtasks.filter((s) => s.is_done).length,
    commentCount: row.comments.filter((c) => c.deleted_at === null).length,
    attachmentCount: row.attachments.length,
  };
}

/** All live (not deleted) tasks of a workspace, as board cards. */
export async function fetchTaskCards(supabase: Supabase, workspaceId: string): Promise<TaskCard[]> {
  const res = await supabase
    .from("tasks")
    .select(CARD_COLUMNS)
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .order("created_at");
  return unwrap(res, "tasks").map(toCard);
}

/** One task card, or null if it no longer exists / was deleted. */
export async function fetchTaskCard(supabase: Supabase, taskId: string): Promise<TaskCard | null> {
  const res = await supabase.from("tasks").select(`${CARD_COLUMNS}, deleted_at`).eq("id", taskId).maybeSingle();
  if (res.error) throw new Error(`Failed to load task: ${res.error.message}`);
  const row: (CardRow & { deleted_at: string | null }) | null = res.data;
  if (!row || row.deleted_at) return null;
  return toCard(row);
}

export type TaskDetail = TaskCard & { description: Json | null };

/** Looks a task up by its display key (VEGA-12). */
export async function fetchTaskByKey(supabase: Supabase, workspaceId: string, key: string): Promise<TaskDetail | null> {
  const match = /^([A-Za-z][A-Za-z0-9]{1,9})-(\d+)$/.exec(key.trim());
  if (!match) return null;
  const [, projectKey, number] = match;

  const projects = unwrap(
    await supabase
      .from("projects")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("key", projectKey.toUpperCase())
      .is("deleted_at", null)
      .limit(1),
    "project",
  );
  if (!projects[0]) return null;

  const res = await supabase
    .from("tasks")
    .select(`${CARD_COLUMNS}, description, deleted_at`)
    .eq("project_id", projects[0].id)
    .eq("number", Number(number))
    .maybeSingle();
  if (res.error) throw new Error(`Failed to load task: ${res.error.message}`);
  const row: (CardRow & { description: Json | null; deleted_at: string | null }) | null = res.data;
  if (!row || row.deleted_at) return null;
  return { ...toCard(row), description: row.description };
}

export type TaskPatch = Partial<
  Pick<
    TaskCard,
    | "title" | "type" | "statusId" | "priority" | "assigneeId" | "reporterId" | "cycleId"
    | "boardRank" | "backlogRank" | "dueDate" | "publishDate" | "platform"
    | "estimateMinutes" | "storyPoints" | "parentTaskId"
  >
> & { description?: Json | null };

function patchToColumns(patch: TaskPatch, actorId: string | null): TablesUpdate<"tasks"> {
  const columns: TablesUpdate<"tasks"> = {};
  if (patch.title !== undefined) columns.title = patch.title;
  if (patch.type !== undefined) columns.type = patch.type;
  if (patch.statusId !== undefined) columns.status_id = patch.statusId;
  if (patch.priority !== undefined) columns.priority = patch.priority;
  if (patch.assigneeId !== undefined) columns.assignee_id = patch.assigneeId;
  if (patch.reporterId !== undefined) columns.reporter_id = patch.reporterId;
  if (patch.cycleId !== undefined) columns.cycle_id = patch.cycleId;
  if (patch.boardRank !== undefined) columns.board_rank = patch.boardRank;
  if (patch.backlogRank !== undefined) columns.backlog_rank = patch.backlogRank;
  if (patch.dueDate !== undefined) columns.due_date = patch.dueDate;
  if (patch.publishDate !== undefined) columns.publish_date = patch.publishDate;
  if (patch.platform !== undefined) columns.platform = patch.platform;
  if (patch.estimateMinutes !== undefined) columns.estimate_minutes = patch.estimateMinutes;
  if (patch.storyPoints !== undefined) columns.story_points = patch.storyPoints;
  if (patch.parentTaskId !== undefined) columns.parent_task_id = patch.parentTaskId;
  if (patch.description !== undefined) columns.description = patch.description;
  if (actorId) columns.updated_by = actorId;
  return columns;
}

export async function patchTask(supabase: Supabase, taskId: string, patch: TaskPatch, actorId: string | null): Promise<void> {
  const { error } = await supabase.from("tasks").update(patchToColumns(patch, actorId)).eq("id", taskId);
  if (error) throw new Error(error.message);
}

export async function setTaskDeleted(supabase: Supabase, taskId: string, deleted: boolean, actorId: string | null): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ deleted_at: deleted ? new Date().toISOString() : null, ...(actorId ? { updated_by: actorId } : {}) })
    .eq("id", taskId);
  if (error) throw new Error(error.message);
}

export type NewTask = {
  projectId: string;
  title: string;
  type?: TaskType;
  statusId: string;
  priority?: TaskPriority;
  assigneeId?: string | null;
  cycleId?: string | null;
  boardRank?: string | null;
  backlogRank?: string | null;
  dueDate?: string | null;
  publishDate?: string | null;
  platform?: Platform | null;
  estimateMinutes?: number | null;
  description?: Json | null;
};

/** Inserts a task; the database assigns its number (VEGA-12) and workspace. Returns the new task id. */
export async function insertTask(supabase: Supabase, task: NewTask, actorId: string | null): Promise<string> {
  // workspace_id and number are set by a trigger from the project; the generated insert
  // type still lists them as required, hence the placeholders.
  const row: TablesInsert<"tasks"> = {
    workspace_id: "00000000-0000-0000-0000-000000000000",
    number: 0,
    project_id: task.projectId,
    title: task.title,
    type: task.type ?? "other",
    status_id: task.statusId,
    priority: task.priority ?? "medium",
    assignee_id: task.assigneeId ?? null,
    reporter_id: actorId,
    updated_by: actorId,
    cycle_id: task.cycleId ?? null,
    board_rank: task.boardRank ?? null,
    backlog_rank: task.backlogRank ?? null,
    due_date: task.dueDate ?? null,
    publish_date: task.publishDate ?? null,
    platform: task.platform ?? null,
    estimate_minutes: task.estimateMinutes ?? null,
    description: task.description ?? null,
  };
  const res = await supabase.from("tasks").insert(row).select("id").single();
  if (res.error) throw new Error(res.error.message);
  return res.data.id;
}
