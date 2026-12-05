/**
 * Parses "1h 30m", "90m", "1.5h", "2h", or a bare "45" (minutes) into minutes.
 * Returns null when the text isn't a duration; "" means "clear" and is handled by the caller.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text);

  const pattern = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/g;
  let total = 0;
  let consumed = "";
  for (const match of text.matchAll(pattern)) {
    const value = Number(match[1]);
    total += match[2].startsWith("h") ? value * 60 : value;
    consumed += match[0];
  }
  if (consumed.length === 0 || text.replace(/\s+/g, "") !== consumed.replace(/\s+/g, "")) return null;
  return Math.round(total);
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null || minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  return h ? `${h}h` : `${m}m`;
}
