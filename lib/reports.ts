import { addDays, addMonths, differenceInCalendarDays, format, parseISO, startOfMonth, subMonths, subWeeks } from "date-fns";
import { HOURS_PER_PERSON } from "@/lib/cycle";
import type { TimeLog } from "@/lib/queries/time";
import type { Client, Cycle, Project, TaskCard, TaskType, TeamMember, WorkflowStatus } from "@/lib/types";
import { nowInTimeZone, weekRange } from "@/lib/utils/dates";

export const CONTENT_TYPES: TaskType[] = ["reel", "post", "carousel", "story"];

export type ReportFilters = {
  start: string;
  end: string;
  clientId: string | null;
  projectId: string | null;
  personId: string | null;
};

export type ReportInput = {
  filters: ReportFilters;
  today: string;
  timezone: string;
  weekStartsOn: number;
  tasks: TaskCard[];
  logs: TimeLog[];
  team: TeamMember[];
  projects: Project[];
  clients: Client[];
  cycles: Cycle[];
  statusById: Map<string, WorkflowStatus>;
  blockedIds: Set<string>;
};

/** Calendar date (YYYY-MM-DD) of a timestamp in the workspace timezone. */
export function localDate(iso: string, timezone: string): string {
  return nowInTimeZone(timezone, new Date(iso)).today;
}

function inRange(date: string | null, start: string, end: string): date is string {
  return date !== null && date >= start && date <= end;
}

export function buildReport(input: ReportInput) {
  const { filters, today, timezone, statusById } = input;
  const projectById = new Map(input.projects.map((p) => [p.id, p]));
  const clientById = new Map(input.clients.map((c) => [c.id, c]));
  const clientOf = (task: TaskCard) => projectById.get(task.projectId)?.clientId ?? null;
  const isDone = (task: TaskCard) => statusById.get(task.statusId)?.category === "done";
  const doneOn = (task: TaskCard) => (task.completedAt ? localDate(task.completedAt, timezone) : null);

  const tasks = input.tasks.filter(
    (t) =>
      (!filters.clientId || clientOf(t) === filters.clientId) &&
      (!filters.projectId || t.projectId === filters.projectId) &&
      (!filters.personId || t.assigneeId === filters.personId),
  );
  const taskIds = new Set(tasks.map((t) => t.id));
  const taskById = new Map(input.tasks.map((t) => [t.id, t]));
  const logs = input.logs.filter(
    (l) =>
      inRange(l.date, filters.start, filters.end) &&
      (!filters.personId || l.userId === filters.personId) &&
      (filters.clientId || filters.projectId ? taskIds.has(l.taskId) : true),
  );

  // ---- Tiles
  const completed = tasks.filter((t) => isDone(t) && inRange(doneOn(t), filters.start, filters.end));
  const withDue = completed.filter((t) => t.dueDate);
  const onTime = withDue.filter((t) => (doneOn(t) ?? "") <= (t.dueDate ?? ""));
  const open = tasks.filter((t) => !isDone(t));
  const overdue = open.filter((t) => t.dueDate !== null && t.dueDate < today);
  const minutes = logs.reduce((sum, l) => sum + l.minutes, 0);
  const activeCycle = input.cycles.find((c) => c.status === "active") ?? null;
  const cycleTasks = activeCycle ? tasks.filter((t) => t.cycleId === activeCycle.id) : [];
  const tiles = {
    completed: completed.length,
    onTimePct: withDue.length > 0 ? Math.round((onTime.length / withDue.length) * 100) : null,
    onTimeOf: withDue.length,
    overdue: overdue.length,
    hours: minutes / 60,
    cycle: activeCycle
      ? { name: activeCycle.name, done: cycleTasks.filter(isDone).length, total: cycleTasks.length }
      : null,
  };

  // ---- Workload: open tasks per person vs weekly capacity
  const people = filters.personId ? input.team.filter((m) => m.id === filters.personId) : input.team;
  const workload = people.map((person) => {
    const mine = open.filter((t) => t.assigneeId === person.id);
    const hours = mine.reduce((sum, t) => sum + (t.estimateMinutes ?? 0), 0) / 60;
    return {
      id: person.id,
      name: person.full_name.split(" ")[0],
      openTasks: mine.length,
      hours: round1(hours),
      capacity: HOURS_PER_PERSON,
      over: hours > HOURS_PER_PERSON,
    };
  });

  // ---- Hours by client / project
  const hoursByClient = new Map<string, number>();
  const hoursByProject = new Map<string, number>();
  for (const log of logs) {
    const task = taskById.get(log.taskId);
    const project = task ? projectById.get(task.projectId) : undefined;
    const clientKey = project?.clientId ?? "none";
    hoursByClient.set(clientKey, (hoursByClient.get(clientKey) ?? 0) + log.minutes / 60);
    const projectKey = project?.id ?? "none";
    hoursByProject.set(projectKey, (hoursByProject.get(projectKey) ?? 0) + log.minutes / 60);
  }
  const byClient = [...hoursByClient].map(([id, hours]) => {
    const client = clientById.get(id);
    return { id, name: client?.name ?? "No client", color: client?.brandColor ?? "#94A3B8", hours: round1(hours) };
  });
  const byProject = [...hoursByProject].map(([id, hours]) => {
    const project = projectById.get(id);
    const client = project?.clientId ? clientById.get(project.clientId) : undefined;
    return {
      id,
      name: project ? `${project.key} · ${project.name}` : "Unknown project",
      color: client?.brandColor ?? project?.color ?? "#94A3B8",
      hours: round1(hours),
    };
  });

  // ---- Throughput: completed per week. At least 8 weeks so the line has a shape.
  const lastWeek = weekRange(filters.end, input.weekStartsOn);
  const firstWeekStart = weekRange(
    minDate(filters.start, format(subWeeks(parseISO(lastWeek.start), 7), "yyyy-MM-dd")),
    input.weekStartsOn,
  ).start;
  const throughput: { week: string; label: string; completed: number }[] = [];
  for (let cursor = parseISO(firstWeekStart); cursor <= parseISO(lastWeek.start); cursor = addDays(cursor, 7)) {
    const start = format(cursor, "yyyy-MM-dd");
    const end = format(addDays(cursor, 6), "yyyy-MM-dd");
    throughput.push({
      week: start,
      label: format(cursor, "d MMM"),
      completed: tasks.filter((t) => isDone(t) && inRange(doneOn(t), start, end)).length,
    });
  }

  // ---- Velocity: completed tasks per cycle (cycles that overlap the range, or the last 8)
  const startedCycles = input.cycles
    .filter((c) => c.status !== "planned")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const overlapping = startedCycles.filter((c) => c.endDate >= filters.start && c.startDate <= filters.end);
  const velocityCycles = overlapping.length >= 2 ? overlapping : startedCycles.slice(-8);
  const velocity = velocityCycles.map((c) => ({
    id: c.id,
    name: c.name,
    completed: tasks.filter((t) => t.cycleId === c.id && isDone(t)).length,
    planned: tasks.filter((t) => t.cycleId === c.id).length,
  }));

  // ---- Cycle time: average days from created to done, by type (tasks completed in range)
  const cycleTimeMap = new Map<TaskType, number[]>();
  for (const task of completed) {
    if (!task.completedAt) continue;
    const days = Math.max(0, (Date.parse(task.completedAt) - Date.parse(task.createdAt)) / 86_400_000);
    cycleTimeMap.set(task.type, [...(cycleTimeMap.get(task.type) ?? []), days]);
  }
  const cycleTime = [...cycleTimeMap].map(([type, list]) => ({
    type,
    days: round1(list.reduce((a, b) => a + b, 0) / list.length),
    count: list.length,
  }));

  // ---- Content output: published content per client per month (at least 6 months)
  const lastMonth = startOfMonth(parseISO(filters.end));
  const firstMonth = startOfMonth(parseISO(minDate(filters.start, format(subMonths(lastMonth, 5), "yyyy-MM-dd"))));
  const published = tasks.filter((t) => CONTENT_TYPES.includes(t.type) && isDone(t));
  const clientsInOutput = new Map<string, { name: string; color: string }>();
  const contentOutput: Record<string, string | number>[] = [];
  for (let month = firstMonth; month <= lastMonth; month = addMonths(month, 1)) {
    const key = format(month, "yyyy-MM");
    const row: Record<string, string | number> = { month: key, label: format(month, "MMM yy") };
    for (const task of published) {
      const when = task.publishDate ?? doneOn(task);
      if (!when || when.slice(0, 7) !== key) continue;
      const clientId = clientOf(task) ?? "none";
      const client = clientById.get(clientId);
      clientsInOutput.set(clientId, { name: client?.name ?? "No client", color: client?.brandColor ?? "#94A3B8" });
      row[clientId] = Number(row[clientId] ?? 0) + 1;
    }
    contentOutput.push(row);
  }

  // ---- Overdue and blocked
  const attention = open
    .filter((t) => (t.dueDate !== null && t.dueDate < today) || input.blockedIds.has(t.id))
    .map((t) => ({
      task: t,
      overdueDays: t.dueDate && t.dueDate < today ? differenceInCalendarDays(parseISO(today), parseISO(t.dueDate)) : 0,
      blocked: input.blockedIds.has(t.id),
    }))
    .sort((a, b) => b.overdueDays - a.overdueDays);

  return {
    tiles,
    workload,
    byClient,
    byProject,
    throughput,
    velocity,
    cycleTime,
    contentOutput,
    contentClients: [...clientsInOutput].map(([id, v]) => ({ id, ...v })),
    attention,
    completed,
    logs,
  };
}

export type Report = ReturnType<typeof buildReport>;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function minDate(a: string, b: string): string {
  return a < b ? a : b;
}
