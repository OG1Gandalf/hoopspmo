"use client";

import { formatDistanceToNow, parseISO } from "date-fns";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { PLATFORMS, PRIORITIES, TASK_TYPES } from "@/lib/domain";
import { formatDuration } from "@/lib/duration";
import { useActivity } from "@/lib/hooks/use-task-detail";
import { useLookups, useTasks } from "@/lib/hooks/use-workspace-data";
import type { ActivityEntry } from "@/lib/queries/task-details";
import type { Platform, TaskPriority, TaskType } from "@/lib/types";

type FieldChange = { from?: unknown; to?: unknown; changed?: boolean };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const str = (v: unknown) => (typeof v === "string" ? v : null);

/**
 * Human sentences for one task log row ("moved this to Shoot (from Ideas)"). One row can yield
 * several lines. Pass `subject` (e.g. `VEGA-2 "Edit reel"`) to name the task instead of "this".
 */
export function useDescribeActivity() {
  const { team } = useIdentity();
  const { statusById, cycleById } = useLookups();
  const { tasks } = useTasks();
  const nameOf = (id: unknown) => team.find((m) => m.id === id)?.full_name ?? "someone";
  const taskKeyOf = (id: unknown) => tasks.find((t) => t.id === id)?.key ?? "another task";

  return (entry: Pick<ActivityEntry, "entityType" | "action" | "changes">, subject?: string): string[] => {
    const changes = isRecord(entry.changes) ? entry.changes : {};
    const detail = (key: string) => str(changes[key]);
    const it = subject ?? "this";
    const theTask = subject ?? "this task";
    const on = subject ? ` on ${subject}` : "";

    if (entry.entityType === "comment") {
      if (entry.action === "commented") return [subject ? `commented on ${subject}` : "added a comment"];
      if (entry.action === "deleted") return [`deleted a comment${on}`];
      return [`edited a comment${on}`];
    }

    switch (entry.action) {
      case "created": return [`created ${theTask}`];
      case "deleted": return [`deleted ${theTask}`];
      case "restored": return [`restored ${theTask}`];
      case "subtask_added": return [`added subtask “${detail("title") ?? ""}”${on}`];
      case "subtask_completed": return [`completed subtask “${detail("title") ?? ""}”${on}`];
      case "subtask_reopened": return [`re-opened subtask “${detail("title") ?? ""}”${on}`];
      case "subtask_renamed": return [`renamed subtask “${detail("from") ?? ""}” to “${detail("to") ?? ""}”${on}`];
      case "subtask_removed": return [`removed subtask “${detail("title") ?? ""}”${on}`];
      case "attachment_added": return [`attached ${detail("file_name") ?? "a file"}${subject ? ` to ${subject}` : ""}`];
      case "attachment_removed": return [`removed attachment ${detail("file_name") ?? ""}${subject ? ` from ${subject}` : ""}`];
      case "label_added": return [`added the label “${detail("label") ?? ""}”${subject ? ` to ${subject}` : ""}`];
      case "label_removed": return [`removed the label “${detail("label") ?? ""}”${subject ? ` from ${subject}` : ""}`];
      case "dependency_added": return [`marked ${it} as blocked by ${taskKeyOf(changes.blocked_by_task_id)}`];
      case "dependency_removed": return [`removed the blocker ${taskKeyOf(changes.blocked_by_task_id)}${subject ? ` from ${subject}` : ""}`];
      default:
    }

    const lines: string[] = [];
    for (const [field, raw] of Object.entries(changes)) {
      if (!isRecord(raw)) continue;
      const change: FieldChange = raw;
      const to = change.to;
      const from = change.from;
      switch (field) {
        case "status_id": {
          const verb = entry.action === "completed" ? `completed ${it} and moved it to` : `moved ${it} to`;
          lines.push(`${verb} ${statusById.get(String(to))?.name ?? "another column"} (from ${statusById.get(String(from))?.name ?? "?"})`);
          break;
        }
        case "assignee_id":
          lines.push(to ? `assigned ${it} to ${nameOf(to)}` : `unassigned ${nameOf(from)}${subject ? ` from ${subject}` : ""}`);
          break;
        case "reporter_id": lines.push(`changed the reporter${on} to ${to ? nameOf(to) : "nobody"}`); break;
        case "priority":
          lines.push(`set priority${on} to ${PRIORITIES[to as TaskPriority]?.label ?? String(to)}`);
          break;
        case "type": lines.push(`changed the type${on} to ${TASK_TYPES[to as TaskType]?.label ?? String(to)}`); break;
        case "title": lines.push(subject ? `renamed “${String(from)}” to “${String(to)}”` : `renamed this to “${String(to)}”`); break;
        case "due_date": lines.push(to ? `set the due date${on} to ${String(to)}` : `cleared the due date${on}`); break;
        case "publish_date": lines.push(to ? `set the publish date${on} to ${String(to)}` : `cleared the publish date${on}`); break;
        case "platform":
          lines.push(to ? `set the platform${on} to ${PLATFORMS[to as Platform]?.label ?? String(to)}` : `cleared the platform${on}`);
          break;
        case "cycle_id":
          lines.push(to ? `moved ${it} into ${cycleById.get(String(to))?.name ?? "a cycle"}` : `moved ${it} to the backlog`);
          break;
        case "estimate_minutes": lines.push(to ? `set the estimate${on} to ${formatDuration(Number(to))}` : `cleared the estimate${on}`); break;
        case "story_points": lines.push(to ? `set story points${on} to ${String(to)}` : `cleared story points${on}`); break;
        case "parent_task_id": lines.push(to ? `made ${it} a child of ${taskKeyOf(to)}` : `detached ${it} from its parent`); break;
        case "description": lines.push(`edited the description${on}`); break;
        case "completed_at": break; // covered by the status line
        default: break;
      }
    }
    return lines;
  };
}

export function ActivityFeed({ taskId }: { taskId: string }) {
  const { team } = useIdentity();
  const { data, isPending, error } = useActivity(taskId);
  const describe = useDescribeActivity();

  if (isPending) return <p className="text-sm text-muted-foreground">Loading history…</p>;
  if (error) return <p role="alert" className="text-sm font-semibold text-destructive">{error.message}</p>;

  const rows = (data ?? []).flatMap((entry) => describe(entry).map((text, i) => ({ entry, text, key: `${entry.id}-${i}` })));
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Nothing has happened yet.</p>;

  return (
    <ol className="space-y-3" aria-label="Task history">
      {rows.map(({ entry, text, key }) => {
        const actor = team.find((m) => m.id === entry.actorId);
        return (
          <li key={key} className="flex items-start gap-2.5 text-sm">
            {actor ? <PersonAvatar person={actor} size="sm" /> : <span aria-hidden className="size-6 rounded-full bg-muted" />}
            <p className="min-w-0 flex-1">
              <span className="font-bold">{actor?.full_name ?? "Someone"}</span> {text}
              <time dateTime={entry.createdAt} className="ml-2 text-xs text-muted-foreground" title={new Date(entry.createdAt).toLocaleString()}>
                {formatDistanceToNow(parseISO(entry.createdAt), { addSuffix: true })}
              </time>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
