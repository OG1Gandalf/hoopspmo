import { PRIORITIES } from "@/lib/domain";
import type { TaskPatch } from "@/lib/queries/tasks";
import { PRIORITY_KEYS, type Client, type TaskCard, type TeamMember } from "@/lib/types";
import type { GroupBy } from "./filters";

export type Lane = {
  key: string;
  label: string;
  member?: TeamMember;
  color?: string;
  /** What a card takes on when dropped into this lane; null = not allowed. */
  dropPatch: TaskPatch | null;
  tasks: TaskCard[];
};

type Context = {
  team: TeamMember[];
  clients: Client[];
  clientIdOfProject: (projectId: string) => string | null;
};

const NONE = "none";

export function buildLanes(tasks: TaskCard[], group: GroupBy, ctx: Context): Lane[] {
  if (group === "none") {
    return [{ key: "all", label: "All", dropPatch: {}, tasks }];
  }

  const keyOf = (task: TaskCard): string => {
    if (group === "assignee") return task.assigneeId ?? NONE;
    if (group === "client") return ctx.clientIdOfProject(task.projectId) ?? NONE;
    return task.priority;
  };

  let lanes: Lane[];
  if (group === "assignee") {
    lanes = [
      ...ctx.team.map<Lane>((m) => ({
        key: m.id, label: m.full_name, member: m, dropPatch: { assigneeId: m.id }, tasks: [],
      })),
      { key: NONE, label: "Unassigned", dropPatch: { assigneeId: null }, tasks: [] },
    ];
  } else if (group === "client") {
    lanes = [
      ...ctx.clients.map<Lane>((c) => ({
        key: c.id, label: c.name, color: c.brandColor, dropPatch: null, tasks: [],
      })),
      { key: NONE, label: "No client", dropPatch: null, tasks: [] },
    ];
  } else {
    lanes = PRIORITY_KEYS.map<Lane>((p) => ({
      key: p, label: PRIORITIES[p].label, dropPatch: { priority: p }, tasks: [],
    }));
  }

  const byKey = new Map(lanes.map((l) => [l.key, l]));
  for (const task of tasks) byKey.get(keyOf(task))?.tasks.push(task);

  const visible = lanes.filter((l) => l.tasks.length > 0);
  return visible.length ? visible : [{ key: "all", label: "All", dropPatch: {}, tasks: [] }];
}
