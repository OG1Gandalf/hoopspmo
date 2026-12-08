"use client";

import {
  closestCorners, DndContext, DragOverlay, KeyboardSensor, PointerSensor, pointerWithin, TouchSensor,
  useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useMemo, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import type { GroupBy } from "@/lib/board/filters";
import type { Lane } from "@/lib/board/lanes";
import {
  categoryFromColumnId,
  isCategoryColumnId,
  resolveCategoryColumn,
} from "@/lib/board/columns";
import { sortByBoardRank } from "@/lib/board/ranks";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import type { TaskCard, WorkflowStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { QuickAdd } from "./quick-add";
import { SortableTaskCard, TaskCardView } from "./task-card";

type DragData = { type: "task" | "cell"; laneKey: string; statusId: string; task?: TaskCard };

/** Prefer whatever is directly under the pointer (card or empty column area); fall back to nearest. */
const collisionDetection: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length ? within : closestCorners(args);
};

type Props = {
  statuses: WorkflowStatus[];
  lanes: Lane[];
  group: GroupBy;
  /** Set on a single-project board with no swimlanes: enables inline quick-add. */
  quickAddProjectId: string | null;
};

export function BoardView({ statuses, lanes, group, quickAddProjectId }: Props) {
  const { me, team } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const { projectById, clientById, labelById, statusById } = useLookups();
  const { moveTask } = useTaskActions();
  const { openTask } = useOpenTask();
  const today = useToday();
  const [activeTask, setActiveTask] = useState<TaskCard | null>(null);
  const [overCell, setOverCell] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Long-press on touch screens so scrolling the board still works.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const teamById = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);
  const totals = useMemo(() => {
    const map = new Map<string, number>();
    for (const lane of lanes) for (const t of lane.tasks) map.set(t.statusId, (map.get(t.statusId) ?? 0) + 1);
    return map;
  }, [lanes]);

  const stripFor = (task: TaskCard) => {
    const project = projectById.get(task.projectId);
    const client = project?.clientId ? clientById.get(project.clientId) : undefined;
    return client?.brandColor ?? project?.color ?? "#8b5cf6";
  };

  const viewProps = (task: TaskCard) => ({
    task,
    stripColor: stripFor(task),
    assignee: task.assigneeId ? teamById.get(task.assigneeId) : undefined,
    labels: task.labelIds.flatMap((id) => labelById.get(id) ?? []),
    today,
    isDone:
      statusById.get(task.statusId)?.category === "done" ||
      categoryFromColumnId(task.statusId) === "done",
  });

  const cellOf = (laneKey: string, statusId: string): TaskCard[] =>
    sortByBoardRank(lanes.find((l) => l.key === laneKey)?.tasks.filter((t) => t.statusId === statusId) ?? []);

  const onDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as DragData | undefined;
    setActiveTask(data?.task ?? null);
  };

  const onDragOver = (event: DragOverEvent) => {
    const data = event.over?.data.current as DragData | undefined;
    setOverCell(data ? `${data.laneKey}:${data.statusId}` : null);
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    setOverCell(null);
    const { active, over } = event;
    const from = active.data.current as DragData | undefined;
    const to = over?.data.current as DragData | undefined;
    if (!over || !from?.task || !to) return;

    const task = from.task;
    const toLane = lanes.find((l) => l.key === to.laneKey);
    if (!toLane) return;

    let alsoPatch = undefined;
    if (toLane.key !== from.laneKey) {
      if (!toLane.dropPatch) {
        toast("A card's client comes from its project, so it can't change lane by dragging.");
        return;
      }
      alsoPatch = toLane.dropPatch;
    }

    const column = cellOf(toLane.key, to.statusId).filter((t) => t.id !== task.id);
    let index = column.length;
    if (to.type === "task") {
      const overIndex = column.findIndex((t) => t.id === over.id);
      if (overIndex >= 0) {
        const moved = active.rect.current.translated;
        const below = moved ? moved.top + moved.height / 2 > over.rect.top + over.rect.height / 2 : false;
        index = below ? overIndex + 1 : overIndex;
      }
    }

    if (!alsoPatch || Object.keys(alsoPatch).length === 0) {
      const sameCell = to.laneKey === from.laneKey && to.statusId === from.statusId;
      if (sameCell) {
        const original = cellOf(from.laneKey, from.statusId).findIndex((t) => t.id === task.id);
        if (original === index) return; // dropped where it already was
      }
    }

    let toStatusId = to.statusId;
    if (isCategoryColumnId(toStatusId)) {
      const category = categoryFromColumnId(toStatusId);
      const resolved = category ? resolveCategoryColumn(meta, task.projectId, category) : null;
      if (!resolved) {
        toast("That project has no column in this category yet.");
        return;
      }
      toStatusId = resolved.id;
    }

    void moveTask({ task, toStatusId, columnTasks: column, toIndex: index, alsoPatch });
  };

  /** Arrow keys move focus between cards (Enter / A / 1-4 are handled on the card). */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (activeTask || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement;
    const card = target.closest<HTMLElement>("[data-card-id]");
    if (!card || card !== target) return;
    const lane = card.dataset.lane;
    const col = Number(card.dataset.col);
    const row = Number(card.dataset.row);
    const cards = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(`[data-lane="${CSS.escape(lane ?? "")}"]`));

    let next: HTMLElement | undefined;
    if (event.key === "ArrowDown") {
      next = cards.find((c) => Number(c.dataset.col) === col && Number(c.dataset.row) === row + 1);
    } else if (event.key === "ArrowUp") {
      next = cards.find((c) => Number(c.dataset.col) === col && Number(c.dataset.row) === row - 1);
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const step = event.key === "ArrowRight" ? 1 : -1;
      for (let c = col + step; c >= 0 && c < statuses.length && !next; c += step) {
        const inColumn = cards.filter((x) => Number(x.dataset.col) === c);
        next = inColumn.find((x) => Number(x.dataset.row) === row) ?? inColumn[inColumn.length - 1];
      }
    } else {
      return;
    }
    event.preventDefault();
    next?.focus();
  };

  const grid = { gridTemplateColumns: `repeat(${statuses.length}, minmax(17rem, 1fr))` };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveTask(null);
        setOverCell(null);
      }}
    >
      <div
        onKeyDown={onKeyDown}
        className="-mx-4 min-h-0 flex-1 overflow-auto px-4 pb-4 md:-mx-8 md:px-8"
        aria-label="Task board"
      >
        <div className="min-w-max space-y-3">
          <div className="sticky top-0 z-10 grid gap-3 bg-background/90 pb-1 backdrop-blur" style={grid}>
            {statuses.map((status) => {
              const count = totals.get(status.id) ?? 0;
              const limit = status.wipLimit;
              const over = limit !== null && count > limit;
              const atLimit = limit !== null && count === limit;
              return (
                <div key={status.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5">
                  <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: status.color }} />
                  <h2 className="truncate text-sm font-bold">{status.name}</h2>
                  <span
                    title={limit !== null ? `WIP limit ${limit}` : undefined}
                    className={cn(
                      "ml-auto rounded-lg bg-card px-2 py-0.5 text-xs font-bold tabular-nums text-muted-foreground",
                      atLimit && "bg-soon/20 text-soon",
                      over && "bg-overdue/20 text-overdue",
                    )}
                  >
                    {limit !== null ? `${count}/${limit}` : count}
                  </span>
                </div>
              );
            })}
          </div>

          {lanes.map((lane) => (
            <section key={lane.key} aria-label={group === "none" ? undefined : lane.label} className="space-y-2">
              {group !== "none" ? (
                <div className="sticky left-0 flex w-fit items-center gap-2 rounded-xl bg-card px-3 py-1.5 text-sm font-bold shadow-xs">
                  {lane.member ? <PersonAvatar person={lane.member} size="sm" /> : null}
                  {lane.color ? <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: lane.color }} /> : null}
                  {lane.label}
                  <span className="text-xs tabular-nums text-muted-foreground">{lane.tasks.length}</span>
                </div>
              ) : null}
              <div className="grid gap-3" style={grid}>
                {statuses.map((status, column) => (
                  <Cell
                    key={status.id}
                    laneKey={lane.key}
                    status={status}
                    tasks={cellOf(lane.key, status.id)}
                    column={column}
                    highlighted={overCell === `${lane.key}:${status.id}`}
                    renderCard={(task, row) => (
                      <SortableTaskCard
                        key={task.id}
                        {...viewProps(task)}
                        position={{ laneKey: lane.key, statusId: status.id, column, row }}
                        onOpen={(t) => openTask(t.key)}
                        meId={me?.id ?? null}
                      />
                    )}
                    footer={
                      quickAddProjectId && group === "none" ? (
                        <QuickAdd projectId={quickAddProjectId} statusId={status.id} />
                      ) : null
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <DragOverlay>
        {activeTask ? <TaskCardView {...viewProps(activeTask)} className="rotate-2 cursor-grabbing shadow-xl ring-2 ring-primary/40" /> : null}
      </DragOverlay>
    </DndContext>
  );
}

type CellProps = {
  laneKey: string;
  status: WorkflowStatus;
  tasks: TaskCard[];
  column: number;
  highlighted: boolean;
  renderCard: (task: TaskCard, row: number) => React.ReactNode;
  footer: React.ReactNode;
};

function Cell({ laneKey, status, tasks, column, highlighted, renderCard, footer }: CellProps) {
  const { setNodeRef } = useDroppable({
    id: `cell:${laneKey}:${status.id}`,
    data: { type: "cell", laneKey, statusId: status.id } satisfies DragData,
  });

  return (
    <div
      className={cn(
        "flex min-h-24 flex-col gap-2 rounded-3xl bg-muted p-2 transition-colors",
        highlighted && "bg-accent ring-2 ring-primary/40",
      )}
      data-column={column}
    >
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-12 flex-1 flex-col gap-2" aria-label={`${status.name} tasks`}>
          {tasks.map((task, row) => renderCard(task, row))}
        </ul>
      </SortableContext>
      {footer}
    </div>
  );
}
