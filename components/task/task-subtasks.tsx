"use client";

import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQueryClient } from "@tanstack/react-query";
import { GripVertical, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useRefreshTask, useSubtasks } from "@/lib/hooks/use-task-detail";
import { addSubtask, deleteSubtask, updateSubtask, type Subtask } from "@/lib/queries/task-details";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TaskSubtasks({ task }: { task: TaskCard }) {
  const queryClient = useQueryClient();
  const refresh = useRefreshTask();
  const { data: subtasks = [], isPending } = useSubtasks(task.id);
  const [title, setTitle] = useState("");
  const key = queryKeys.subtasks(task.id);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    }
    await refresh(task.id, [key]);
  };

  const add = async () => {
    const clean = title.trim();
    if (!clean) return;
    setTitle("");
    await run(() => addSubtask(getBrowserSupabase(), task.id, clean, subtasks.length));
  };

  const toggle = async (subtask: Subtask, isDone: boolean) => {
    queryClient.setQueryData<Subtask[]>(key, (old) => old?.map((s) => (s.id === subtask.id ? { ...s, isDone } : s)));
    await run(() => updateSubtask(getBrowserSupabase(), subtask.id, { isDone }));
  };

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = subtasks.findIndex((s) => s.id === active.id);
    const to = subtasks.findIndex((s) => s.id === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(subtasks, from, to);
    queryClient.setQueryData<Subtask[]>(key, next.map((s, position) => ({ ...s, position })));
    await run(async () => {
      const supabase = getBrowserSupabase();
      await Promise.all(next.map((s, position) => (s.position === position ? null : updateSubtask(supabase, s.id, { position }))));
    });
  };

  const done = subtasks.filter((s) => s.isDone).length;

  return (
    <section aria-labelledby="subtasks-heading" className="space-y-2">
      <div className="flex items-center gap-3">
        <h3 id="subtasks-heading" className="text-sm font-extrabold">Subtasks</h3>
        {subtasks.length > 0 ? (
          <>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={subtasks.length}
              aria-valuenow={done}
              aria-label="Subtasks done"
              className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / subtasks.length) * 100}%` }} />
            </div>
            <span className="text-xs font-bold tabular-nums text-muted-foreground">{done}/{subtasks.length}</span>
          </>
        ) : null}
      </div>

      {isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => void onDragEnd(e)}>
        <SortableContext items={subtasks.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-1">
            {subtasks.map((s) => (
              <SubtaskRow
                key={s.id}
                subtask={s}
                onToggle={(isDone) => void toggle(s, isDone)}
                onRename={(next) => void run(() => updateSubtask(getBrowserSupabase(), s.id, { title: next }))}
                onAssign={(assigneeId) => void run(() => updateSubtask(getBrowserSupabase(), s.id, { assigneeId }))}
                onDelete={() => void run(() => deleteSubtask(getBrowserSupabase(), s.id))}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a subtask…" aria-label="New subtask" />
        <Button type="submit" variant="secondary" disabled={!title.trim()}>
          <Plus aria-hidden /> Add
        </Button>
      </form>
    </section>
  );
}

type RowProps = {
  subtask: Subtask;
  onToggle: (isDone: boolean) => void;
  onRename: (title: string) => void;
  onAssign: (assigneeId: string | null) => void;
  onDelete: () => void;
};

function SubtaskRow({ subtask, onToggle, onRename, onAssign, onDelete }: RowProps) {
  const { team } = useIdentity();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: subtask.id });
  const [text, setText] = useState(subtask.title);
  const [seen, setSeen] = useState(subtask.title);
  if (seen !== subtask.title) {
    setSeen(subtask.title);
    setText(subtask.title);
  }
  const assignee = team.find((m) => m.id === subtask.assigneeId);

  const commit = () => {
    const clean = text.trim();
    if (!clean) setText(subtask.title);
    else if (clean !== subtask.title) onRename(clean);
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("flex items-center gap-1.5 rounded-lg bg-muted/40 px-1.5 py-1", isDragging && "opacity-60")}
    >
      <button
        type="button"
        aria-label={`Reorder ${subtask.title}`}
        className="cursor-grab touch-none rounded p-0.5 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
      <Checkbox checked={subtask.isDone} onCheckedChange={(c) => onToggle(c === true)} aria-label={`Mark “${subtask.title}” done`} />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        aria-label="Subtask title"
        className={cn("min-w-0 flex-1 bg-transparent px-1 py-0.5 text-sm font-medium outline-none focus:rounded focus:ring-2 focus:ring-ring/50", subtask.isDone && "text-muted-foreground line-through")}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<button type="button" aria-label="Assign subtask" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
        >
          {assignee ? (
            <PersonAvatar person={assignee} size="sm" />
          ) : (
            <span className="grid size-6 place-items-center rounded-full border border-dashed border-border text-[0.65rem] text-muted-foreground">?</span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {team.map((m) => (
            <DropdownMenuItem key={m.id} onClick={() => onAssign(m.id)}>
              <PersonAvatar person={m} size="sm" /> {m.full_name}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onClick={() => onAssign(null)}>Unassigned</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${subtask.title}`} onClick={onDelete}>
        <X aria-hidden />
      </Button>
    </li>
  );
}
