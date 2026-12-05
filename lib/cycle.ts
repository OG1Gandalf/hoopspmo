import { addDays, differenceInCalendarDays, eachDayOfInterval, format, getWeek, parseISO } from "date-fns";
import type { Cycle, CycleReport, TaskCard, WorkflowStatus } from "@/lib/types";
import { weekRange } from "@/lib/utils/dates";

/** Default weekly capacity when a person has no custom hours field. */
export const HOURS_PER_PERSON = 40;

export type CapacityTone = "ok" | "busy" | "over";

export type BurndownPoint = {
  date: string;
  label: string;
  /** Remaining work if the team burns linearly to zero by the last day. */
  ideal: number;
  /** Remaining incomplete tasks at the end of this day; null for days still in the future. */
  actual: number | null;
};

function weekStarts(weekStartsOn: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  return ((((weekStartsOn % 7) + 7) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6);
}

/** "Week 49 · 1 Dec–7 Dec" from a Monday–Sunday (or workspace-week) range. */
export function nameForRange(start: string, end: string, weekStartsOn: number): string {
  const from = parseISO(start);
  const to = parseISO(end);
  return `Week ${getWeek(from, { weekStartsOn: weekStarts(weekStartsOn) })} · ${format(from, "d MMM")}–${format(to, "d MMM")}`;
}

/** The week after `endDate`, using the workspace's week start. */
export function nextWeekAfter(endDate: string, weekStartsOn: number): { start: string; end: string } {
  return weekRange(format(addDays(parseISO(endDate), 1), "yyyy-MM-dd"), weekStartsOn);
}

/** Dates for a newly created cycle: the week after the latest existing one, or this week. */
export function defaultCycleRange(cycles: Cycle[], today: string, weekStartsOn: number): { start: string; end: string } {
  const last = [...cycles].sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
  if (!last) return weekRange(today, weekStartsOn);
  return nextWeekAfter(last.endDate, weekStartsOn);
}

/** The cycle the backlog plans into: the active one, else the soonest planned. */
export function pickPlanningCycle(cycles: Cycle[]): Cycle | null {
  const active = cycles.find((c) => c.status === "active");
  if (active) return active;
  const planned = cycles.filter((c) => c.status === "planned").sort((a, b) => a.startDate.localeCompare(b.startDate));
  return planned[0] ?? null;
}

export function capacityHours(memberCount: number): number {
  return Math.max(memberCount, 1) * HOURS_PER_PERSON;
}

export function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return "0h";
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
}

export function committedHours(tasks: { estimateMinutes: number | null }[]): number {
  return tasks.reduce((sum, task) => sum + (task.estimateMinutes ?? 0), 0) / 60;
}

export function capacityTone(committed: number, capacity: number): CapacityTone {
  if (capacity <= 0) return committed > 0 ? "over" : "ok";
  const ratio = committed / capacity;
  if (ratio > 1) return "over";
  if (ratio > 0.8) return "busy";
  return "ok";
}

export function daysLeft(endDate: string, today: string): number {
  return Math.max(0, differenceInCalendarDays(parseISO(endDate), parseISO(today)));
}

export function isDoneStatus(status: WorkflowStatus | undefined): boolean {
  return status?.category === "done";
}

export function cycleProgress(
  tasks: TaskCard[],
  statusById: Map<string, WorkflowStatus>,
): { done: number; total: number } {
  const total = tasks.length;
  const done = tasks.filter((t) => isDoneStatus(statusById.get(t.statusId))).length;
  return { done, total };
}

export function unfinishedTasks(tasks: TaskCard[], statusById: Map<string, WorkflowStatus>): TaskCard[] {
  return tasks.filter((t) => !isDoneStatus(statusById.get(t.statusId)));
}

/**
 * Remaining-task burndown. A task counts as remaining on day D unless it was
 * completed on D or earlier (`completed_at` date, UTC). Future days have no actual.
 */
export function burndownSeries(
  cycle: { startDate: string; endDate: string },
  tasks: { completedAt: string | null }[],
  today: string,
): BurndownPoint[] {
  const start = parseISO(cycle.startDate);
  const end = parseISO(cycle.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];
  const days = eachDayOfInterval({ start, end });
  const total = tasks.length;
  const last = Math.max(days.length - 1, 1);
  return days.map((day, i) => {
    const date = format(day, "yyyy-MM-dd");
    return {
      date,
      label: format(day, "d"),
      ideal: total * (1 - i / last),
      actual: date <= today ? tasks.filter((t) => !t.completedAt || t.completedAt.slice(0, 10) > date).length : null,
    };
  });
}

export function parseCycleReport(value: unknown): CycleReport | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.completed !== "number" || typeof row.unfinished !== "number") return null;
  return {
    completed: row.completed,
    unfinished: row.unfinished,
    hoursLogged: typeof row.hoursLogged === "number" ? row.hoursLogged : 0,
    topContributorId: typeof row.topContributorId === "string" ? row.topContributorId : null,
    goalMet: row.goalMet === true,
  };
}

export function reportsFromSettings(settings: Record<string, unknown>): Record<string, CycleReport> {
  const raw = settings.cycle_reports;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, CycleReport> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const parsed = parseCycleReport(value);
    if (parsed) out[id] = parsed;
  }
  return out;
}

export function buildCycleReport(input: {
  tasks: TaskCard[];
  statusById: Map<string, WorkflowStatus>;
  minutesByUser: Record<string, number>;
  hasGoal: boolean;
}): CycleReport {
  const done = input.tasks.filter((t) => isDoneStatus(input.statusById.get(t.statusId)));
  const unfinished = input.tasks.length - done.length;
  const counts = new Map<string, number>();
  for (const task of done) {
    if (!task.assigneeId) continue;
    counts.set(task.assigneeId, (counts.get(task.assigneeId) ?? 0) + 1);
  }
  let topContributorId: string | null = null;
  let best = -1;
  for (const [id, count] of counts) {
    const hours = input.minutesByUser[id] ?? 0;
    if (count > best || (count === best && hours > (topContributorId ? (input.minutesByUser[topContributorId] ?? 0) : -1))) {
      best = count;
      topContributorId = id;
    }
  }
  const hoursLogged = Object.values(input.minutesByUser).reduce((sum, n) => sum + n, 0) / 60;
  return {
    completed: done.length,
    unfinished,
    hoursLogged,
    topContributorId,
    goalMet: input.hasGoal && unfinished === 0 && input.tasks.length > 0,
  };
}
