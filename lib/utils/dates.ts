import { addDays, format, parseISO, subDays } from "date-fns";

/** Today's date (YYYY-MM-DD) and hour (0-23) in the given IANA timezone. */
export function nowInTimeZone(timeZone: string, now: Date = new Date()): { today: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { today: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

/** First and last day (YYYY-MM-DD) of the week containing `today`. weekStartsOn: 0 = Sun ... 6 = Sat. */
export function weekRange(today: string, weekStartsOn: number): { start: string; end: string } {
  const date = parseISO(today);
  const offset = (date.getDay() - weekStartsOn + 7) % 7;
  const start = subDays(date, offset);
  return { start: format(start, "yyyy-MM-dd"), end: format(addDays(start, 6), "yyyy-MM-dd") };
}

export function greetingFor(hour: number): { text: string } {
  if (hour < 5) return { text: "Burning the midnight oil" };
  if (hour < 12) return { text: "Good morning" };
  if (hour < 17) return { text: "Good afternoon" };
  if (hour < 21) return { text: "Good evening" };
  return { text: "Good night" };
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Elapsed running time, `m:ss` or `h:mm:ss`. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

export function daysOfRange(start: string, end: string): string[] {
  const out: string[] = [];
  let cursor = parseISO(start);
  const last = parseISO(end);
  while (cursor <= last) {
    out.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }
  return out;
}
