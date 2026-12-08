"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ColumnEditor } from "@/components/columns/column-editor";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { validateColumnDrafts, type ColumnDraft } from "@/lib/board/column-draft";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { saveProjectColumns } from "@/lib/queries/columns";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { WorkflowStatus } from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
};

function toDrafts(statuses: WorkflowStatus[]): ColumnDraft[] {
  return statuses.map((s) => ({
    key: s.id,
    id: s.id,
    name: s.name,
    emoji: s.emoji ?? "",
    color: s.color,
    category: s.category,
    position: s.position,
    wipLimit: s.wipLimit,
    wipEnabled: s.wipLimit != null,
    showsOnCalendar: Boolean(s.showsOnCalendar),
  }));
}

export function EditColumnsSheet({ open, onOpenChange, projectId }: Props) {
  const { workspace } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const { tasks } = useTasks();
  const queryClient = useQueryClient();
  const statuses = useMemo(
    () => meta.statuses.filter((s) => s.projectId === projectId),
    [meta.statuses, projectId],
  );
  const [drafts, setDrafts] = useState<ColumnDraft[]>([]);
  const [removed, setRemoved] = useState<{ id: string; moveTo: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [baseline, setBaseline] = useState(statuses.map((s) => s.id).join(","));

  useEffect(() => {
    if (!open) return;
    setDrafts(toDrafts(statuses));
    setRemoved([]);
    setBaseline(statuses.map((s) => `${s.id}:${s.name}:${s.position}:${s.category}`).join("|"));
  }, [open, statuses]);

  const taskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of tasks) {
      if (t.projectId !== projectId) continue;
      counts[t.statusId] = (counts[t.statusId] ?? 0) + 1;
    }
    return counts;
  }, [tasks, projectId]);

  const issues = validateColumnDrafts(drafts);
  const liveFingerprint = statuses.map((s) => `${s.id}:${s.name}:${s.position}:${s.category}`).join("|");
  const stale = open && baseline !== liveFingerprint && baseline.length > 0;

  const save = async () => {
    if (issues.length) {
      toast.error("Fix the column list before saving.");
      return;
    }
    if (stale) {
      toast.message("Columns were updated by someone else — reload the editor?");
      return;
    }
    setBusy(true);
    try {
      const supabase = getBrowserSupabase();
      const removedIds = removed.map((r) => r.id);
      const moveTargets = Object.fromEntries(removed.filter((r) => r.moveTo).map((r) => [r.id, r.moveTo!]));
      await saveProjectColumns(supabase, workspace.id, projectId, drafts, removedIds, moveTargets);
      await queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.tasks(workspace.id) });
      toast.success("Columns saved", {
        description: "Changes apply for everyone on this board",
        duration: 5000,
      });
      onOpenChange(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Couldn't save columns";
      if (/permission|forbidden|policy|can_edit/i.test(message)) {
        toast.error("Only project admins can edit columns");
      } else {
        toast.error(message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Edit columns</SheetTitle>
          <SheetDescription>Changes apply for everyone on this board.</SheetDescription>
        </SheetHeader>
        {stale ? (
          <div className="mx-4 rounded-xl bg-amber-500/15 px-3 py-2 text-sm font-semibold text-amber-900 dark:text-amber-100">
            Columns were updated by someone else.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                setDrafts(toDrafts(statuses));
                setRemoved([]);
                setBaseline(liveFingerprint);
              }}
            >
              Reload the editor?
            </button>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          <ColumnEditor
            drafts={drafts}
            onChange={setDrafts}
            taskCounts={taskCounts}
            onRequestRemove={(draft, moveTo) => {
              if (draft.id) setRemoved((prev) => [...prev, { id: draft.id!, moveTo }]);
            }}
          />
        </div>
        <SheetFooter className="gap-2 sm:flex-row">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={busy || issues.length > 0} onClick={() => void save()}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
