import { PRIORITY_KEYS, TASK_TYPE_KEYS, type TaskCard, type TaskPriority, type TaskType } from "@/lib/types";

export type GroupBy = "none" | "assignee" | "client" | "priority";
/** "active" = the running cycle, "all" = every non-backlog task, otherwise a cycle id. */
export type CycleView = string;

export type BoardFilters = {
  assignees: string[]; // profile ids, or "none" for unassigned
  client: string | null;
  type: TaskType | null;
  priority: TaskPriority | null;
  label: string | null;
  dueFrom: string | null;
  dueTo: string | null;
  mine: boolean;
  q: string;
  group: GroupBy;
  cycle: CycleView;
};

export const DEFAULT_FILTERS: BoardFilters = {
  assignees: [],
  client: null,
  type: null,
  priority: null,
  label: null,
  dueFrom: null,
  dueTo: null,
  mine: false,
  q: "",
  group: "none",
  cycle: "active",
};

const GROUPS: GroupBy[] = ["none", "assignee", "client", "priority"];
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Filters live in the URL (?assignee=…&type=…) so a filtered view can be shared as a link. */
export function parseFilters(params: URLSearchParams): BoardFilters {
  const type = params.get("type");
  const priority = params.get("priority");
  const group = params.get("group");
  const from = params.get("from");
  const to = params.get("to");
  return {
    assignees: params.get("assignee")?.split(",").filter(Boolean) ?? [],
    client: params.get("client"),
    type: TASK_TYPE_KEYS.find((t) => t === type) ?? null,
    priority: PRIORITY_KEYS.find((p) => p === priority) ?? null,
    label: params.get("label"),
    dueFrom: from && isoDate.test(from) ? from : null,
    dueTo: to && isoDate.test(to) ? to : null,
    mine: params.get("mine") === "1",
    q: params.get("q") ?? "",
    group: GROUPS.find((g) => g === group) ?? "none",
    cycle: params.get("cycle") || "active",
  };
}

/** Writes filters into a copy of `base`, keeping unrelated params (like ?task=VEGA-12). */
export function serializeFilters(filters: BoardFilters, base: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(base);
  const set = (key: string, value: string | null) => {
    if (value) params.set(key, value);
    else params.delete(key);
  };
  set("assignee", filters.assignees.length ? filters.assignees.join(",") : null);
  set("client", filters.client);
  set("type", filters.type);
  set("priority", filters.priority);
  set("label", filters.label);
  set("from", filters.dueFrom);
  set("to", filters.dueTo);
  set("mine", filters.mine ? "1" : null);
  set("q", filters.q.trim() ? filters.q : null);
  set("group", filters.group === "none" ? null : filters.group);
  set("cycle", filters.cycle === "active" ? null : filters.cycle);
  return params;
}

export function hasActiveFilters(f: BoardFilters): boolean {
  return (
    f.assignees.length > 0 || f.client !== null || f.type !== null || f.priority !== null ||
    f.label !== null || f.dueFrom !== null || f.dueTo !== null || f.mine || f.q.trim() !== ""
  );
}

type FilterContext = {
  meId: string | null;
  activeCycleId: string | null;
  clientIdOfProject: (projectId: string) => string | null;
};

export function applyFilters(tasks: TaskCard[], f: BoardFilters, ctx: FilterContext): TaskCard[] {
  const needle = f.q.trim().toLowerCase();
  return tasks.filter((t) => {
    if (f.cycle === "all") {
      if (t.cycleId === null) return false;
    } else if (f.cycle === "active") {
      // With no running cycle, fall back to every non-backlog task rather than an empty board.
      if (ctx.activeCycleId ? t.cycleId !== ctx.activeCycleId : t.cycleId === null) return false;
    } else if (t.cycleId !== f.cycle) {
      return false;
    }

    if (f.mine && t.assigneeId !== ctx.meId) return false;
    if (f.assignees.length) {
      const matches = f.assignees.some((a) => (a === "none" ? t.assigneeId === null : t.assigneeId === a));
      if (!matches) return false;
    }
    if (f.client && ctx.clientIdOfProject(t.projectId) !== f.client) return false;
    if (f.type && t.type !== f.type) return false;
    if (f.priority && t.priority !== f.priority) return false;
    if (f.label && !t.labelIds.includes(f.label)) return false;
    if (f.dueFrom || f.dueTo) {
      if (!t.dueDate) return false;
      if (f.dueFrom && t.dueDate < f.dueFrom) return false;
      if (f.dueTo && t.dueDate > f.dueTo) return false;
    }
    if (needle && !t.title.toLowerCase().includes(needle) && !t.key.toLowerCase().includes(needle)) return false;
    return true;
  });
}
