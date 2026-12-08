"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import {
  COLUMN_COLORS,
  COLUMN_EMOJIS,
  addDraftColumn,
  issueMessage,
  reorderDrafts,
  validateColumnDrafts,
  type ColumnDraft,
} from "@/lib/board/column-draft";
import { categoryLabel } from "@/lib/queries/columns";
import type { StatusCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

const CATEGORIES: { value: StatusCategory; label: string }[] = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "review", label: "Review" },
  { value: "done", label: "Done" },
];

type Props = {
  drafts: ColumnDraft[];
  onChange: (next: ColumnDraft[]) => void;
  /** Existing column id → task count (for delete dialog). */
  taskCounts?: Record<string, number>;
  onRequestRemove?: (draft: ColumnDraft, moveToId: string | null) => void;
  compact?: boolean;
};

export function ColumnEditor({ drafts, onChange, taskCounts = {}, onRequestRemove, compact }: Props) {
  const issues = useMemo(() => validateColumnDrafts(drafts), [drafts]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [pendingDelete, setPendingDelete] = useState<ColumnDraft | null>(null);
  const [moveTo, setMoveTo] = useState<string>("");

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = drafts.findIndex((d) => d.key === active.id);
    const to = drafts.findIndex((d) => d.key === over.id);
    if (from < 0 || to < 0) return;
    onChange(reorderDrafts(drafts, from, to));
  };

  const moveWithAlt = (key: string, dir: -1 | 1) => {
    const from = drafts.findIndex((d) => d.key === key);
    if (from < 0) return;
    const to = from + dir;
    if (to < 0 || to >= drafts.length) return;
    onChange(reorderDrafts(drafts, from, to));
  };

  const patch = (key: string, partial: Partial<ColumnDraft>) => {
    onChange(drafts.map((d) => (d.key === key ? { ...d, ...partial } : d)));
  };

  const askDelete = (draft: ColumnDraft) => {
    const count = draft.id ? taskCounts[draft.id] ?? 0 : 0;
    if (count > 0) {
      setPendingDelete(draft);
      setMoveTo(drafts.find((d) => d.key !== draft.key && d.id)?.id ?? "");
      return;
    }
    onRequestRemove?.(draft, null);
    onChange(drafts.filter((d) => d.key !== draft.key));
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const target = moveTo || null;
    onRequestRemove?.(pendingDelete, target);
    onChange(drafts.filter((d) => d.key !== pendingDelete.key));
    setPendingDelete(null);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Category decides how this column counts in sprints and reports. Tasks moved to a Done column count as completed.
      </p>
      {issues.length > 0 ? (
        <ul className="space-y-1 rounded-xl bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive" role="alert">
          {issues.map((issue, i) => (
            <li key={`${issue.type}-${i}`}>{issueMessage(issue)}</li>
          ))}
        </ul>
      ) : null}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={drafts.map((d) => d.key)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {drafts.map((draft) => (
              <SortableColumnRow
                key={draft.key}
                draft={draft}
                compact={compact}
                onPatch={(partial) => patch(draft.key, partial)}
                onDelete={() => askDelete(draft)}
                onAltArrow={moveWithAlt}
                onAddAfter={() => onChange(addDraftColumn(drafts, draft.key))}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <Button
        type="button"
        variant="outline"
        className="rounded-xl"
        disabled={drafts.length >= 15}
        onClick={() => onChange(addDraftColumn(drafts))}
      >
        <Plus aria-hidden /> Add column
      </Button>

      <Dialog open={Boolean(pendingDelete)} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move tasks, then delete</DialogTitle>
            <DialogDescription>
              {pendingDelete && (taskCounts[pendingDelete.id ?? ""] ?? 0) > 0
                ? `${taskCounts[pendingDelete.id ?? ""]} tasks are in “${pendingDelete.name}”. Move them to:`
                : "Choose where tasks should go."}
            </DialogDescription>
          </DialogHeader>
          <OptionSelect
            aria-label="Target column"
            value={moveTo || null}
            onValueChange={(v) => setMoveTo(v ?? "")}
            options={drafts
              .filter((d) => d.key !== pendingDelete?.key && d.id)
              .map((d) => ({ value: d.id!, label: d.name }))}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button type="button" disabled={!moveTo} onClick={confirmDelete}>
              Delete &amp; move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SortableColumnRow({
  draft,
  compact,
  onPatch,
  onDelete,
  onAltArrow,
  onAddAfter,
}: {
  draft: ColumnDraft;
  compact?: boolean;
  onPatch: (partial: Partial<ColumnDraft>) => void;
  onDelete: () => void;
  onAltArrow: (key: string, dir: -1 | 1) => void;
  onAddAfter: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: draft.key });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "rounded-xl border border-border bg-card p-2 shadow-xs",
        isDragging && "opacity-80 ring-2 ring-ring",
        compact ? "space-y-2" : "space-y-2 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2",
      )}
      onKeyDown={(e) => {
        if (!e.altKey) return;
        if (e.key === "ArrowUp") {
          e.preventDefault();
          onAltArrow(draft.key, -1);
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          onAltArrow(draft.key, 1);
        }
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="cursor-grab touch-none text-muted-foreground"
          aria-label={`Reorder ${draft.name}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
        <select
          aria-label="Emoji"
          className="h-8 w-14 rounded-lg border border-input bg-transparent px-1 text-sm"
          value={draft.emoji}
          onChange={(e) => onPatch({ emoji: e.target.value })}
        >
          <option value="">—</option>
          {COLUMN_EMOJIS.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
        <Input
          value={draft.name}
          onChange={(e) => onPatch({ name: e.target.value })}
          aria-label="Column name"
          className="h-8 min-w-[8rem] flex-1"
          maxLength={30}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-1">
          {COLUMN_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={draft.color === c}
              aria-label={c}
              className={cn("size-5 rounded-full", draft.color === c && "ring-2 ring-foreground ring-offset-1")}
              style={{ backgroundColor: c }}
              onClick={() => onPatch({ color: c })}
            />
          ))}
        </div>
        <OptionSelect
          size="sm"
          className="w-36"
          aria-label="Category"
          value={draft.category}
          onValueChange={(v) => v && onPatch({ category: v as StatusCategory })}
          options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
        />
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Checkbox
            checked={draft.wipEnabled}
            onCheckedChange={(v) =>
              onPatch({ wipEnabled: Boolean(v), wipLimit: Boolean(v) ? draft.wipLimit ?? 5 : null })
            }
          />
          WIP
        </label>
        {draft.wipEnabled ? (
          <Input
            type="number"
            min={1}
            max={99}
            value={draft.wipLimit ?? ""}
            onChange={(e) => onPatch({ wipLimit: e.target.value === "" ? null : Number(e.target.value) })}
            className="h-8 w-16"
            aria-label="WIP limit"
          />
        ) : null}
        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <Checkbox
            checked={draft.showsOnCalendar}
            onCheckedChange={(v) => onPatch({ showsOnCalendar: Boolean(v) })}
          />
          Calendar
        </label>
        <Button type="button" size="icon-xs" variant="ghost" aria-label="Add column after" onClick={onAddAfter}>
          <Plus className="size-3.5" />
        </Button>
        <Button type="button" size="icon-xs" variant="ghost" aria-label={`Delete ${draft.name}`} onClick={onDelete}>
          <Trash2 className="size-3.5" />
        </Button>
      </div>
      <p className="sr-only">
        {draft.name} · {categoryLabel(draft.category)}
      </p>
    </li>
  );
}

/** Mini preview of columns as a horizontal strip. */
export function ColumnMiniPreview({ drafts }: { drafts: ColumnDraft[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl bg-muted/60 p-2" aria-hidden>
      {drafts.map((d) => (
        <div
          key={d.key}
          className="min-w-[4.5rem] flex-1 rounded-lg px-1.5 py-2 text-center text-[10px] font-bold text-white shadow-xs"
          style={{ backgroundColor: d.color }}
        >
          <div className="truncate">{d.emoji ? `${d.emoji} ` : ""}{d.name || "…"}</div>
        </div>
      ))}
    </div>
  );
}
