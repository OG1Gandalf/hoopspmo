import { formatDuration } from "@/lib/duration";
import type { NameIndex, WorkspaceActivity } from "@/lib/queries/activity";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const ACTION_OPTIONS = [
  { value: "created", label: "Created" },
  { value: "updated", label: "Updated" },
  { value: "moved", label: "Moved" },
  { value: "assigned", label: "Assigned" },
  { value: "completed", label: "Completed" },
  { value: "deleted", label: "Deleted" },
  { value: "restored", label: "Restored" },
  { value: "commented", label: "Commented" },
  { value: "logged_time", label: "Logged time" },
  { value: "started_cycle", label: "Started cycle" },
  { value: "completed_cycle", label: "Completed cycle" },
  { value: "joined", label: "Joined" },
] as const;

export type ActionFilter = (typeof ACTION_OPTIONS)[number]["value"];

export function taskSubject(task: { key: string; title: string } | undefined): string | undefined {
  if (!task) return undefined;
  return `${task.key} “${task.title}”`;
}

/** Non-task sentences (cycles, projects, clients, time, members, settings). */
export function describeWorkspaceEntry(entry: WorkspaceActivity, names: NameIndex): string[] {
  const changes = isRecord(entry.changes) ? entry.changes : {};
  const field = (key: string) => {
    const raw = changes[key];
    return isRecord(raw) ? raw : null;
  };

  switch (entry.entityType) {
    case "cycle": {
      const name = (entry.entityId && names.cycles.get(entry.entityId)?.name) || "a cycle";
      if (entry.action === "created") return [`created cycle ${name}`];
      if (entry.action === "deleted") return [`deleted cycle ${name}`];
      if (entry.action === "started_cycle") return [`started ${name}`];
      if (entry.action === "completed_cycle") return [`completed ${name}`];
      return [`updated cycle ${name}`];
    }
    case "project": {
      const project = entry.entityId ? names.projects.get(entry.entityId) : undefined;
      const label = project ? `${project.key} (${project.name})` : "a project";
      if (entry.action === "created") return [`created project ${label}`];
      if (entry.action === "deleted") return [`deleted project ${label}`];
      if (entry.action === "restored") return [`restored project ${label}`];
      const rename = field("name");
      if (rename?.to) return [`renamed project ${label} to “${String(rename.to)}”`];
      return [`updated project ${label}`];
    }
    case "client": {
      const client = entry.entityId ? names.clients.get(entry.entityId) : undefined;
      const label = client?.name ?? "a client";
      if (entry.action === "created") return [`added client ${label}`];
      if (entry.action === "deleted") return [`deleted client ${label}`];
      if (entry.action === "restored") return [`restored client ${label}`];
      const rename = field("name");
      if (rename?.to) return [`renamed client ${label} to “${String(rename.to)}”`];
      return [`updated client ${label}`];
    }
    case "time_log": {
      const task = entry.taskId ? names.tasks.get(entry.taskId) : undefined;
      const subject = taskSubject(task);
      const amount = entry.minutes !== null ? formatDuration(entry.minutes) : "time";
      if (entry.action === "logged_time" || entry.action === "created") {
        return [subject ? `logged ${amount} on ${subject}` : `logged ${amount}`];
      }
      if (entry.action === "deleted") return [subject ? `removed a time log from ${subject}` : "removed a time log"];
      return [subject ? `updated a time log on ${subject}` : "updated a time log"];
    }
    case "standup":
      if (entry.action === "created") return ["posted a standup"];
      return ["updated their standup"];
    case "member":
      return [`joined the workspace`];
    case "settings":
      return ["updated workspace settings"];
    default:
      return [`${entry.action} ${entry.entityType}`];
  }
}

export function haystack(actor: string, lines: string[], taskKey?: string): string {
  return [actor, taskKey, ...lines].filter(Boolean).join(" ").toLowerCase();
}
