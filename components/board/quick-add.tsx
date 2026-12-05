"use client";

import { Plus } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { planInsert, sortByBoardRank } from "@/lib/board/ranks";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";

type Props = { projectId: string; statusId: string };

/** Inline "type a title, press Enter" card creation at the bottom of a column. */
export function QuickAdd({ projectId, statusId }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { createTask } = useTaskActions();
  const { tasks } = useTasks();
  const { meta } = useWorkspaceMeta();
  const { me } = useIdentity();

  const submit = async () => {
    const clean = title.trim();
    if (!clean || busy) return;
    setBusy(true);
    const column = sortByBoardRank(tasks.filter((t) => t.projectId === projectId && t.statusId === statusId));
    const created = await createTask({
      projectId,
      title: clean,
      statusId,
      assigneeId: me?.id ?? null,
      cycleId: meta.cycles.find((c) => c.status === "active")?.id ?? null,
      boardRank: planInsert(column, column.length).rank,
    });
    setBusy(false);
    if (created) {
      setTitle("");
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void submit();
    } else if (event.key === "Escape") {
      setTitle("");
      setOpen(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Plus className="size-4" aria-hidden /> Add task
      </button>
    );
  }

  return (
    <input
      ref={inputRef}
      autoFocus
      value={title}
      disabled={busy}
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => {
        if (!title.trim()) setOpen(false);
      }}
      placeholder="Task title, then Enter"
      aria-label="New task title"
      className="w-full rounded-xl border border-primary/40 bg-card px-3 py-2 text-sm font-medium outline-none ring-3 ring-ring/20 placeholder:text-muted-foreground"
    />
  );
}
