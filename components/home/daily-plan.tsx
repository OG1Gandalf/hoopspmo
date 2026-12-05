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
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PlayTimerButton } from "@/components/time/timer-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { confettiBurst, playSound } from "@/lib/fun";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups } from "@/lib/hooks/use-workspace-data";
import {
  addPlanItem,
  deletePlanItem,
  ensureDailyPlan,
  patchPlanItem,
  reorderPlanItems,
  type DailyPlan,
  type PlanItem,
} from "@/lib/queries/plans";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

type Props = {
  plan: DailyPlan | null;
  tasks: TaskCard[];
  myTasks: TaskCard[];
};

export function DailyPlanCard({ plan, tasks, myTasks }: Props) {
  const { me, workspace } = useIdentity();
  const today = useToday();
  const queryClient = useQueryClient();
  const { openTask } = useOpenTask();
  const { statusById } = useLookups();
  const [custom, setCustom] = useState("");
  const items = plan?.items ?? [];
  const key = queryKeys.plan(workspace.id, me?.id ?? "", today);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const withPlan = async (fn: (planId: string) => Promise<void>) => {
    if (!me) {
      toast("Pick who you are first");
      return;
    }
    try {
      const planId = await ensureDailyPlan(getBrowserSupabase(), workspace.id, me.id, today);
      await fn(planId);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update the plan");
    }
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(items, from, to).map((i) => i.id);
    void reorderPlanItems(getBrowserSupabase(), next).then(refresh).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Couldn't reorder");
    });
  };

  const inPlan = new Set(items.map((i) => i.taskId).filter(Boolean));
  const suggestions = myTasks.filter((t) => statusById.get(t.statusId)?.category !== "done" && !inPlan.has(t.id)).slice(0, 8);

  return (
    <section className="rounded-2xl bg-card p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Today&apos;s plan</h2>
        {suggestions.length > 0 ? (
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() =>
              void withPlan(async (planId) => {
                let position = items.length;
                for (const task of suggestions) {
                  await addPlanItem(getBrowserSupabase(), { planId, taskId: task.id, position });
                  position += 1;
                }
              })
            }
          >
            Pull from my tasks
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className="mb-3 text-sm text-muted-foreground">Nothing planned. Pull assigned tasks or add a custom block.</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-1.5">
              {items.map((item) => (
                <PlanRow
                  key={item.id}
                  item={item}
                  task={item.taskId ? tasks.find((t) => t.id === item.taskId) : undefined}
                  onOpen={openTask}
                  onToggle={(isDone) =>
                    void patchPlanItem(getBrowserSupabase(), item.id, { isDone }).then(() => {
                      if (isDone && items.every((i) => i.id === item.id || i.isDone)) {
                        void confettiBurst();
                        playSound("done");
                        toast.success("Plan cleared. That's the whole day done.");
                      }
                      return refresh();
                    })
                  }
                  onTimes={(startTime, endTime) =>
                    void patchPlanItem(getBrowserSupabase(), item.id, { startTime, endTime }).then(refresh)
                  }
                  onDelete={() => void deletePlanItem(getBrowserSupabase(), item.id).then(refresh)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const title = custom.trim();
          if (!title) return;
          void withPlan(async (planId) => {
            await addPlanItem(getBrowserSupabase(), { planId, customTitle: title, position: items.length });
            setCustom("");
          });
        }}
      >
        <Input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Custom item — Call with client" />
        <Button type="submit" variant="outline" className="rounded-xl" disabled={!custom.trim()}>
          <Plus /> Add
        </Button>
      </form>
    </section>
  );
}

function PlanRow({
  item,
  task,
  onOpen,
  onToggle,
  onTimes,
  onDelete,
}: {
  item: PlanItem;
  task: TaskCard | undefined;
  onOpen: (key: string) => void;
  onToggle: (done: boolean) => void;
  onTimes: (start: string | null, end: string | null) => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const title = item.customTitle ?? task?.title ?? "Untitled";
  const start = (item.startTime ?? "").slice(0, 5);
  const end = (item.endTime ?? "").slice(0, 5);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-xl border border-border px-2 py-1.5",
        isDragging && "opacity-70 shadow-md",
      )}
    >
      <button type="button" className="cursor-grab text-muted-foreground touch-none" aria-label="Reorder" {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <Checkbox checked={item.isDone} onCheckedChange={(c) => onToggle(c === true)} aria-label={`Mark ${title} done`} />
      <button
        type="button"
        className={cn("min-w-0 flex-1 truncate text-left text-sm font-medium", item.isDone && "text-muted-foreground line-through")}
        onClick={() => task && onOpen(task.key)}
        disabled={!task}
      >
        {task ? <span className="mr-1.5 font-semibold tabular-nums text-muted-foreground">{task.key}</span> : null}
        {title}
      </button>
      <div className="order-last flex basis-full items-center gap-1.5 pl-6 sm:order-none sm:basis-auto sm:pl-0">
        <Input
          type="time"
          value={start}
          onChange={(e) => onTimes(e.target.value || null, item.endTime)}
          aria-label="Start time"
          className="h-7 w-[7.2rem]"
        />
        <span aria-hidden className="text-xs text-muted-foreground">to</span>
        <Input
          type="time"
          value={end}
          onChange={(e) => onTimes(item.startTime, e.target.value || null)}
          aria-label="End time"
          className="h-7 w-[7.2rem]"
        />
      </div>
      {task ? <PlayTimerButton taskId={task.id} taskKey={task.key} /> : null}
      <Button size="icon-xs" variant="ghost" aria-label="Remove from plan" onClick={onDelete}>
        <Trash2 />
      </Button>
    </li>
  );
}
