import { describe, expect, it } from "vitest";
import {
  addDraftColumn,
  draftFromTemplateColumns,
  draftsToPayload,
  reorderDrafts,
  validateColumnDrafts,
  type ColumnDraft,
} from "./column-draft";

function baseDrafts(): ColumnDraft[] {
  return draftFromTemplateColumns([
    { name: "To Do", category: "todo", color: "#94A3B8" },
    { name: "Done", category: "done", color: "#22C55E" },
  ]);
}

describe("validateColumnDrafts", () => {
  it("accepts a valid todo+done pair", () => {
    expect(validateColumnDrafts(baseDrafts())).toEqual([]);
  });

  it("rejects empty names and duplicates", () => {
    const drafts = baseDrafts();
    drafts[0]!.name = "  ";
    drafts.push({ ...drafts[1]!, key: "dup", name: "done" });
    const types = validateColumnDrafts(drafts).map((i) => i.type);
    expect(types).toContain("empty_name");
    expect(types).toContain("duplicate_name");
  });

  it("requires todo and done categories", () => {
    const drafts = baseDrafts().map((d) => ({ ...d, category: "in_progress" as const }));
    expect(validateColumnDrafts(drafts).some((i) => i.type === "needs_todo_and_done")).toBe(true);
  });

  it("enforces min and max counts", () => {
    expect(validateColumnDrafts([baseDrafts()[0]!]).some((i) => i.type === "too_few")).toBe(true);
    let many = baseDrafts();
    for (let i = 0; i < 13; i++) many = addDraftColumn(many);
    expect(many).toHaveLength(15);
    expect(addDraftColumn(many)).toHaveLength(15);
    const oversized = [
      ...many,
      { ...many[0]!, key: "overflow", name: "Overflow", category: "todo" as const },
    ];
    expect(validateColumnDrafts(oversized).some((i) => i.type === "too_many")).toBe(true);
  });
});

describe("reorder and payload", () => {
  it("reorders and regenerates positions", () => {
    const drafts = draftFromTemplateColumns([
      { name: "A", category: "todo" },
      { name: "B", category: "in_progress" },
      { name: "C", category: "done" },
    ]);
    const next = reorderDrafts(drafts, 0, 2);
    expect(next.map((d) => d.name)).toEqual(["B", "C", "A"]);
    expect(next[0]!.position < next[1]!.position).toBe(true);
  });

  it("maps drafts to RPC payload shape", () => {
    const drafts = baseDrafts();
    drafts[0]!.wipEnabled = true;
    drafts[0]!.wipLimit = 3;
    const payload = draftsToPayload(drafts);
    expect(payload[0]).toMatchObject({ name: "To Do", category: "todo", wip_limit: 3 });
    expect(payload[1]?.wip_limit).toBeNull();
  });
});
