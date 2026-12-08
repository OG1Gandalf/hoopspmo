import { generateKeyBetween } from "fractional-indexing";
import type { StatusCategory } from "@/lib/types";

export const COLUMN_COLORS = [
  "#94A3B8",
  "#64748B",
  "#3B82F6",
  "#8B5CF6",
  "#A855F7",
  "#F59E0B",
  "#EC4899",
  "#14B8A6",
  "#22C55E",
  "#0EA5E9",
  "#EF4444",
  "#7C3AED",
] as const;

export const COLUMN_EMOJIS = ["📋", "💡", "🎬", "✍️", "🎥", "✂️", "👀", "✅", "📣", "🖼️", "🧱", "🚀"] as const;

export type ColumnDraft = {
  /** Stable client id (existing uuid or local draft id). */
  key: string;
  /** Server id when editing an existing column. */
  id?: string;
  name: string;
  emoji: string;
  color: string;
  category: StatusCategory;
  position: string;
  wipLimit: number | null;
  wipEnabled: boolean;
  showsOnCalendar: boolean;
};

export type ColumnDraftIssue =
  | { type: "empty_name"; key: string }
  | { type: "name_too_long"; key: string }
  | { type: "duplicate_name"; key: string; name: string }
  | { type: "needs_todo_and_done" }
  | { type: "too_few" }
  | { type: "too_many" };

export function draftFromTemplateColumns(
  columns: Array<{
    name: string;
    emoji?: string | null;
    color?: string;
    category?: string;
    wip_limit?: number | null;
    shows_on_calendar?: boolean;
  }>,
): ColumnDraft[] {
  let prev: string | null = null;
  return columns.map((c, index) => {
    const position = generateKeyBetween(prev, null);
    prev = position;
    const wip = c.wip_limit ?? null;
    return {
      key: `draft-${index}-${c.name}`,
      name: c.name,
      emoji: c.emoji ?? "",
      color: c.color ?? COLUMN_COLORS[index % COLUMN_COLORS.length],
      category: (c.category as StatusCategory) || "todo",
      position,
      wipLimit: wip,
      wipEnabled: wip != null,
      showsOnCalendar: Boolean(c.shows_on_calendar) || /schedul/i.test(c.name),
    };
  });
}

export function validateColumnDrafts(drafts: ColumnDraft[]): ColumnDraftIssue[] {
  const issues: ColumnDraftIssue[] = [];
  if (drafts.length < 2) issues.push({ type: "too_few" });
  if (drafts.length > 15) issues.push({ type: "too_many" });

  const seen = new Map<string, string>();
  for (const d of drafts) {
    const trimmed = d.name.trim();
    if (!trimmed) issues.push({ type: "empty_name", key: d.key });
    else if (trimmed.length > 30) issues.push({ type: "name_too_long", key: d.key });
    const lower = trimmed.toLowerCase();
    if (trimmed && seen.has(lower)) issues.push({ type: "duplicate_name", key: d.key, name: trimmed });
    else if (trimmed) seen.set(lower, d.key);
  }

  const hasTodo = drafts.some((d) => d.category === "todo");
  const hasDone = drafts.some((d) => d.category === "done");
  if (!hasTodo || !hasDone) issues.push({ type: "needs_todo_and_done" });

  return issues;
}

export function issueMessage(issue: ColumnDraftIssue): string {
  switch (issue.type) {
    case "empty_name":
      return "Every column needs a name";
    case "name_too_long":
      return "Names can be at most 30 characters";
    case "duplicate_name":
      return `Name already used: ${issue.name}`;
    case "needs_todo_and_done":
      return "A board needs at least one To Do and one Done column";
    case "too_few":
      return "A board needs at least 2 columns";
    case "too_many":
      return "Maximum 15 columns";
  }
}

export function draftsToPayload(drafts: ColumnDraft[]) {
  return drafts.map((d, index) => ({
    name: d.name.trim(),
    emoji: d.emoji || null,
    color: d.color,
    category: d.category,
    position: d.position || String(index + 1).padStart(8, "0"),
    wip_limit: d.wipEnabled ? d.wipLimit : null,
    shows_on_calendar: d.showsOnCalendar,
  }));
}

export function reorderDrafts(drafts: ColumnDraft[], from: number, to: number): ColumnDraft[] {
  if (from === to || from < 0 || to < 0 || from >= drafts.length || to >= drafts.length) return drafts;
  const next = [...drafts];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row);
  let prev: string | null = null;
  return next.map((d) => {
    const position = generateKeyBetween(prev, null);
    prev = position;
    return { ...d, position };
  });
}

export function addDraftColumn(drafts: ColumnDraft[], afterKey?: string): ColumnDraft[] {
  if (drafts.length >= 15) return drafts;
  const insertAt = afterKey ? drafts.findIndex((d) => d.key === afterKey) + 1 : drafts.length;
  const at = insertAt <= 0 ? drafts.length : insertAt;
  const before = at > 0 ? drafts[at - 1]?.position ?? null : null;
  const after = at < drafts.length ? drafts[at]?.position ?? null : null;
  const position = generateKeyBetween(before, after);
  const row: ColumnDraft = {
    key: `draft-new-${Date.now()}`,
    name: "New column",
    emoji: "",
    color: COLUMN_COLORS[drafts.length % COLUMN_COLORS.length],
    category: "in_progress",
    position,
    wipLimit: null,
    wipEnabled: false,
    showsOnCalendar: false,
  };
  const next = [...drafts];
  next.splice(at, 0, row);
  return next;
}
