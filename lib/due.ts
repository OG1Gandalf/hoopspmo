import { differenceInCalendarDays, format, parseISO } from "date-fns";

export type DueTone = "overdue" | "soon" | "normal";

/** Due-date label and urgency: overdue = red, today/tomorrow = orange. */
export function dueInfo(dueDate: string | null, today: string, isDone: boolean): { text: string; tone: DueTone } | null {
  if (!dueDate) return null;
  const date = parseISO(dueDate);
  const days = differenceInCalendarDays(date, parseISO(today));
  if (isDone) return { text: format(date, "d MMM"), tone: "normal" };
  if (days < 0) return { text: `Overdue ${-days}d`, tone: "overdue" };
  if (days === 0) return { text: "Due today", tone: "soon" };
  if (days === 1) return { text: "Due tomorrow", tone: "soon" };
  return { text: format(date, "d MMM"), tone: "normal" };
}

export const DUE_TONE_CLASS: Record<DueTone, string> = {
  overdue: "text-overdue font-bold",
  soon: "text-soon font-bold",
  normal: "text-muted-foreground",
};
