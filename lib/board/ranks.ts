import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

type Ranked = { id: string; boardRank: string | null };

/** Plain code-unit comparison: fractional-index keys must NOT be compared with locale rules. */
export function compareRank(a: string | null, b: string | null): number {
  const x = a ?? "";
  const y = b ?? "";
  return x < y ? -1 : x > y ? 1 : 0;
}

export function sortByBoardRank<T extends Ranked & { createdAt: string }>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => compareRank(a.boardRank, b.boardRank) || a.createdAt.localeCompare(b.createdAt));
}

export function sortByBacklogRank<T extends { backlogRank: string | null; createdAt: string }>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => compareRank(a.backlogRank, b.backlogRank) || a.createdAt.localeCompare(b.createdAt));
}

function isStrictlyAscending(column: Ranked[]): boolean {
  let previous: string | null = null;
  for (const task of column) {
    if (task.boardRank === null) return false;
    if (previous !== null && task.boardRank <= previous) return false;
    previous = task.boardRank;
  }
  return true;
}

export type RankPlan = {
  /** Rank for the task being inserted. */
  rank: string;
  /** Only set when the column had missing/duplicate ranks and had to be renumbered: id -> new rank. */
  rerank: Record<string, string>;
};

/**
 * Where to insert a task at `index` of `column` (the column WITHOUT the moved task, already sorted).
 * Normally only the moved row gets a new rank. If the column's ranks are missing or tied
 * (e.g. rows created by SQL), the whole column is renumbered once.
 */
export function planInsert(column: Ranked[], index: number): RankPlan {
  const at = Math.max(0, Math.min(index, column.length));

  if (isStrictlyAscending(column)) {
    const before = at > 0 ? column[at - 1].boardRank : null;
    const after = at < column.length ? column[at].boardRank : null;
    return { rank: generateKeyBetween(before, after), rerank: {} };
  }

  const keys = generateNKeysBetween(null, null, column.length + 1);
  const rerank: Record<string, string> = {};
  let k = 0;
  column.forEach((task, i) => {
    if (i === at) k += 1; // leave a slot for the inserted task
    rerank[task.id] = keys[k];
    k += 1;
  });
  return { rank: keys[at], rerank };
}

/** Same as planInsert, but the rank lives on `backlogRank`. */
export function planBacklogInsert(column: { id: string; backlogRank: string | null }[], index: number): RankPlan {
  return planInsert(
    column.map((task) => ({ id: task.id, boardRank: task.backlogRank })),
    index,
  );
}
