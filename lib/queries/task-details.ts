import { safeFileName } from "@/lib/attachments";
import type { Json } from "@/lib/supabase/database.types";
import type { Supabase } from "@/lib/supabase/client";

/** Child rows get their real workspace from their parent via a trigger; this is just a type placeholder. */
const WS = "00000000-0000-0000-0000-000000000000";

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

// ---------------------------------------------------------------- subtasks

export type Subtask = { id: string; title: string; isDone: boolean; assigneeId: string | null; position: number };

export async function fetchSubtasks(supabase: Supabase, taskId: string): Promise<Subtask[]> {
  const res = await supabase
    .from("subtasks")
    .select("id, title, is_done, assignee_id, position")
    .eq("task_id", taskId)
    .order("position")
    .order("created_at");
  check(res.error, "Couldn't load subtasks");
  return (res.data ?? []).map((r) => ({
    id: r.id, title: r.title, isDone: r.is_done, assigneeId: r.assignee_id, position: r.position,
  }));
}

export async function addSubtask(supabase: Supabase, taskId: string, title: string, position: number) {
  const res = await supabase.from("subtasks").insert({ workspace_id: WS, task_id: taskId, title, position });
  check(res.error, "Couldn't add the subtask");
}

export async function updateSubtask(
  supabase: Supabase,
  id: string,
  patch: Partial<{ title: string; isDone: boolean; assigneeId: string | null; position: number }>,
) {
  const res = await supabase
    .from("subtasks")
    .update({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.isDone !== undefined ? { is_done: patch.isDone } : {}),
      ...(patch.assigneeId !== undefined ? { assignee_id: patch.assigneeId } : {}),
      ...(patch.position !== undefined ? { position: patch.position } : {}),
    })
    .eq("id", id);
  check(res.error, "Couldn't update the subtask");
}

export async function deleteSubtask(supabase: Supabase, id: string) {
  const res = await supabase.from("subtasks").delete().eq("id", id);
  check(res.error, "Couldn't remove the subtask");
}

// ---------------------------------------------------------------- comments

export type TaskComment = {
  id: string;
  authorId: string;
  body: Json;
  editedAt: string | null;
  createdAt: string;
  reactions: { userId: string; emoji: string }[];
};

export async function fetchComments(supabase: Supabase, taskId: string): Promise<TaskComment[]> {
  const res = await supabase
    .from("comments")
    .select("id, author_id, body, edited_at, created_at, comment_reactions(user_id, emoji)")
    .eq("task_id", taskId)
    .is("deleted_at", null)
    .order("created_at");
  check(res.error, "Couldn't load comments");
  return (res.data ?? []).map((r) => ({
    id: r.id,
    authorId: r.author_id,
    body: r.body,
    editedAt: r.edited_at,
    createdAt: r.created_at,
    reactions: r.comment_reactions.map((x) => ({ userId: x.user_id, emoji: x.emoji })),
  }));
}

export async function addComment(supabase: Supabase, taskId: string, authorId: string, body: Json) {
  const res = await supabase.from("comments").insert({ workspace_id: WS, task_id: taskId, author_id: authorId, body });
  check(res.error, "Couldn't post the comment");
}

export async function editComment(supabase: Supabase, id: string, body: Json) {
  const res = await supabase.from("comments").update({ body, edited_at: new Date().toISOString() }).eq("id", id);
  check(res.error, "Couldn't save the comment");
}

export async function deleteComment(supabase: Supabase, id: string) {
  const res = await supabase.from("comments").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  check(res.error, "Couldn't delete the comment");
}

export async function setReaction(supabase: Supabase, commentId: string, userId: string, emoji: string, on: boolean) {
  if (on) {
    const res = await supabase
      .from("comment_reactions")
      .upsert({ comment_id: commentId, user_id: userId, emoji, workspace_id: WS });
    check(res.error, "Couldn't add the reaction");
  } else {
    const res = await supabase
      .from("comment_reactions")
      .delete()
      .eq("comment_id", commentId)
      .eq("user_id", userId)
      .eq("emoji", emoji);
    check(res.error, "Couldn't remove the reaction");
  }
}

export async function notifyMentions(
  supabase: Supabase,
  input: { workspaceId: string; userIds: string[]; actorName: string; taskKey: string; taskTitle: string; preview: string },
) {
  if (input.userIds.length === 0) return;
  const res = await supabase.from("notifications").insert(
    input.userIds.map((userId) => ({
      workspace_id: input.workspaceId,
      user_id: userId,
      type: "mention",
      title: `${input.actorName} mentioned you on ${input.taskKey}`,
      body: input.preview || input.taskTitle,
      link: `/task/${input.taskKey}`,
    })),
  );
  check(res.error, "Couldn't notify mentioned teammates");
}

// ------------------------------------------------------------- attachments

export type TaskAttachment = {
  id: string;
  fileName: string;
  storagePath: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  linkUrl: string | null;
  uploadedBy: string | null;
  createdAt: string;
};

export async function fetchAttachments(supabase: Supabase, taskId: string): Promise<TaskAttachment[]> {
  const res = await supabase
    .from("attachments")
    .select("id, file_name, storage_path, mime_type, size_bytes, link_url, uploaded_by, created_at")
    .eq("task_id", taskId)
    .order("created_at");
  check(res.error, "Couldn't load attachments");
  return (res.data ?? []).map((r) => ({
    id: r.id, fileName: r.file_name, storagePath: r.storage_path, mimeType: r.mime_type, sizeBytes: r.size_bytes,
    linkUrl: r.link_url, uploadedBy: r.uploaded_by, createdAt: r.created_at,
  }));
}

export async function uploadAttachment(
  supabase: Supabase,
  input: { workspaceId: string; taskId: string; file: File; uploadedBy: string | null },
) {
  const path = `${input.workspaceId}/${input.taskId}/${crypto.randomUUID()}-${safeFileName(input.file.name)}`;
  const up = await supabase.storage.from("attachments").upload(path, input.file, {
    contentType: input.file.type || undefined,
    upsert: false,
  });
  check(up.error, "Upload failed");

  const res = await supabase.from("attachments").insert({
    workspace_id: input.workspaceId,
    task_id: input.taskId,
    uploaded_by: input.uploadedBy,
    file_name: input.file.name,
    storage_path: path,
    mime_type: input.file.type || null,
    size_bytes: input.file.size,
  });
  if (res.error) {
    await supabase.storage.from("attachments").remove([path]); // don't leave an orphan file behind
    check(res.error, "Couldn't save the attachment");
  }
}

export async function addLinkAttachment(
  supabase: Supabase,
  input: { workspaceId: string; taskId: string; url: string; title: string; uploadedBy: string | null },
) {
  const res = await supabase.from("attachments").insert({
    workspace_id: input.workspaceId,
    task_id: input.taskId,
    uploaded_by: input.uploadedBy,
    file_name: input.title,
    link_url: input.url,
  });
  check(res.error, "Couldn't add the link");
}

export async function removeAttachment(supabase: Supabase, attachment: TaskAttachment) {
  const res = await supabase.from("attachments").delete().eq("id", attachment.id);
  check(res.error, "Couldn't remove the attachment");
  if (attachment.storagePath) await supabase.storage.from("attachments").remove([attachment.storagePath]);
}

export async function signedAttachmentUrl(supabase: Supabase, path: string): Promise<string> {
  const res = await supabase.storage.from("attachments").createSignedUrl(path, 3600);
  check(res.error, "Couldn't open the file");
  if (!res.data) throw new Error("Couldn't open the file");
  return res.data.signedUrl;
}

// ---------------------------------------------------------------- activity

export type ActivityEntry = {
  id: string;
  actorId: string | null;
  entityType: string;
  action: string;
  changes: Json | null;
  createdAt: string;
};

export async function fetchActivity(supabase: Supabase, taskId: string): Promise<ActivityEntry[]> {
  const res = await supabase
    .from("activity_log")
    .select("id, actor_id, entity_type, action, changes, created_at")
    .eq("task_id", taskId)
    .order("created_at", { ascending: false })
    .limit(200);
  check(res.error, "Couldn't load activity");
  return (res.data ?? []).map((r) => ({
    id: r.id, actorId: r.actor_id, entityType: r.entity_type, action: r.action, changes: r.changes, createdAt: r.created_at,
  }));
}

// ------------------------------------------------- watchers, blockers, labels

export type TaskExtras = { watcherIds: string[]; blockedByIds: string[] };

export async function fetchTaskExtras(supabase: Supabase, taskId: string): Promise<TaskExtras> {
  const [watchers, blockers] = await Promise.all([
    supabase.from("task_watchers").select("user_id").eq("task_id", taskId),
    supabase.from("task_dependencies").select("blocked_by_task_id").eq("task_id", taskId),
  ]);
  check(watchers.error, "Couldn't load watchers");
  check(blockers.error, "Couldn't load blockers");
  return {
    watcherIds: (watchers.data ?? []).map((w) => w.user_id),
    blockedByIds: (blockers.data ?? []).map((b) => b.blocked_by_task_id),
  };
}

export async function setWatcher(supabase: Supabase, taskId: string, userId: string, on: boolean) {
  const res = on
    ? await supabase.from("task_watchers").upsert({ task_id: taskId, user_id: userId, workspace_id: WS })
    : await supabase.from("task_watchers").delete().eq("task_id", taskId).eq("user_id", userId);
  check(res.error, "Couldn't update watchers");
}

export async function setBlocker(supabase: Supabase, taskId: string, blockedById: string, on: boolean) {
  const res = on
    ? await supabase
        .from("task_dependencies")
        .upsert({ task_id: taskId, blocked_by_task_id: blockedById, workspace_id: WS })
    : await supabase.from("task_dependencies").delete().eq("task_id", taskId).eq("blocked_by_task_id", blockedById);
  check(res.error, "Couldn't update blockers");
}

export async function setTaskLabel(supabase: Supabase, taskId: string, labelId: string, on: boolean) {
  const res = on
    ? await supabase.from("task_labels").upsert({ task_id: taskId, label_id: labelId, workspace_id: WS })
    : await supabase.from("task_labels").delete().eq("task_id", taskId).eq("label_id", labelId);
  check(res.error, "Couldn't update labels");
}

export async function createLabel(supabase: Supabase, workspaceId: string, name: string, color: string) {
  const res = await supabase.from("labels").insert({ workspace_id: workspaceId, name, color }).select("id").single();
  if (res.error) {
    if (res.error.code === "23505") throw new Error(`There's already a label called "${name}".`);
    check(res.error, "Couldn't create the label");
  }
  return res.data?.id ?? "";
}
