import { describe, expect, it } from "vitest";
import {
  categoryBucketId,
  categoryColumnsForAllProjects,
  categoryFromColumnId,
  isCategoryColumnId,
  resolveCategoryColumn,
  statusesForBoard,
} from "./columns";
import type { WorkflowStatus, WorkspaceMeta } from "@/lib/types";

const meta = {
  statuses: [
    {
      id: "c1",
      projectId: "p1",
      name: "Ideas",
      emoji: null,
      color: "#94A3B8",
      position: "00000001",
      category: "todo",
      wipLimit: null,
    },
    {
      id: "c2",
      projectId: "p1",
      name: "Done",
      emoji: null,
      color: "#22C55E",
      position: "00000002",
      category: "done",
      wipLimit: null,
    },
    {
      id: "c3",
      projectId: "p2",
      name: "To Do",
      emoji: null,
      color: "#94A3B8",
      position: "00000001",
      category: "todo",
      wipLimit: null,
    },
  ] satisfies WorkflowStatus[],
  clients: [],
  projects: [],
  labels: [],
  cycles: [],
} as unknown as WorkspaceMeta;

describe("statusesForBoard", () => {
  it("returns only that project's columns, ordered", () => {
    expect(statusesForBoard(meta, "p1").map((s) => s.id)).toEqual(["c1", "c2"]);
    expect(statusesForBoard(meta, null)).toEqual([]);
  });
});

describe("all-projects category board", () => {
  it("exposes four category buckets", () => {
    expect(categoryColumnsForAllProjects().map((c) => c.category)).toEqual([
      "todo",
      "in_progress",
      "review",
      "done",
    ]);
  });

  it("maps a real column into a category bucket", () => {
    expect(categoryBucketId(meta, "c2")).toBe("cat:done");
    expect(isCategoryColumnId("cat:review")).toBe(true);
    expect(categoryFromColumnId("cat:review")).toBe("review");
  });

  it("resolves a category back to a project column", () => {
    expect(resolveCategoryColumn(meta, "p1", "todo")?.id).toBe("c1");
    expect(resolveCategoryColumn(meta, "p2", "done")).toBeNull();
  });
});
