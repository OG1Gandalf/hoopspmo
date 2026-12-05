import type { WorkflowStatus, WorkspaceMeta } from "@/lib/types";

/** Board columns: a project's own statuses if it defined any, otherwise the workspace defaults. */
export function statusesForBoard(meta: WorkspaceMeta, projectId: string | null): WorkflowStatus[] {
  const own = projectId ? meta.statuses.filter((s) => s.projectId === projectId) : [];
  const list = own.length ? own : meta.statuses.filter((s) => s.projectId === null);
  return [...list].sort((a, b) => a.position - b.position);
}
