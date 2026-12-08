import { compareRank } from "@/lib/board/ranks";
import type { StatusCategory, WorkflowStatus, WorkspaceMeta } from "@/lib/types";

const CATEGORY_META: Array<{
  id: `cat:${StatusCategory}`;
  name: string;
  category: StatusCategory;
  color: string;
  position: string;
}> = [
  { id: "cat:todo", name: "To Do", category: "todo", color: "#94A3B8", position: "1" },
  { id: "cat:in_progress", name: "In Progress", category: "in_progress", color: "#3B82F6", position: "2" },
  { id: "cat:review", name: "Review", category: "review", color: "#F59E0B", position: "3" },
  { id: "cat:done", name: "Done", category: "done", color: "#22C55E", position: "4" },
];

/** Board columns for one project. Empty when projectId is null — use categoryColumnsForAllProjects. */
export function statusesForBoard(meta: WorkspaceMeta, projectId: string | null): WorkflowStatus[] {
  if (!projectId) return [];
  return meta.statuses
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => compareRank(a.position, b.position));
}

/** All-projects board: one column per category (cards show their real column name as a chip in CP3). */
export function categoryColumnsForAllProjects(): WorkflowStatus[] {
  return CATEGORY_META.map((c) => ({
    id: c.id,
    projectId: "",
    name: c.name,
    emoji: null,
    color: c.color,
    position: c.position,
    category: c.category,
    wipLimit: null,
  }));
}

export function isCategoryColumnId(id: string): id is `cat:${StatusCategory}` {
  return id.startsWith("cat:");
}

export function categoryFromColumnId(id: string): StatusCategory | null {
  if (!isCategoryColumnId(id)) return null;
  return id.slice(4) as StatusCategory;
}

/** Map a real column id → category bucket id for the all-projects board. */
export function categoryBucketId(meta: WorkspaceMeta, statusId: string): string {
  const status = meta.statuses.find((s) => s.id === statusId);
  return status ? `cat:${status.category}` : "cat:todo";
}

/** Resolve a category bucket to a concrete column in a project (first by position). */
export function resolveCategoryColumn(
  meta: WorkspaceMeta,
  projectId: string,
  category: StatusCategory,
): WorkflowStatus | null {
  return statusesForBoard(meta, projectId).find((s) => s.category === category) ?? null;
}
