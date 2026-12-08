"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Lightbulb, ListTodo, LoaderCircle } from "lucide-react";
import { useMemo, useRef, useState, type MouseEvent } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { planBacklogInsert, sortByBacklogRank, sortByBoardRank } from "@/lib/board/ranks";
import { pickPlanningCycle } from "@/lib/cycle";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { PRIORITIES } from "@/lib/domain";
import { PRIORITY_KEYS, type TaskCard, type TaskPriority } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CyclePanel } from "./cycle-panel";
import { BacklogRow } from "./backlog-row";

type GroupBy = "none" | "project" | "client";

const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length ? within : closestCenter(args);
};

export function BacklogPage() {
  const { team } = useIdentity();
  const { meta, isLoading: metaLoading, error: metaError } = useWorkspaceMeta();
  const { tasks, isLoading: tasksLoading, error: tasksError } = useTasks();
  const { projectById, clientById, statusById } = useLookups();
  const { openTask } = useOpenTask();
  const { createTask, reorderBacklog, updateTask, bulkPatch, bulkDelete, bulkAddLabel } = useTaskActions();
  const today = useToday();
  const [groupBy, setGroupBy] = useState<GroupBy>("none");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [idea, setIdea] = useState("");
  const [activeTask, setActiveTask] = useState<TaskCard | null>(null);
  const lastIndex = useRef<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const planning = pickPlanningCycle(meta.cycles);
  // Prefer a column named Ideas in the first active project; else first todo column.
  const ideasStatus =
    meta.statuses.find((s) => s.projectId === meta.projects[0]?.id && s.name === "Ideas") ??
    meta.statuses.find((s) => s.projectId === meta.projects[0]?.id && s.category === "todo");
  const defaultProject = meta.projects.find((p) => p.status === "active") ?? meta.projects[0];

  const backlog = useMemo(
    () => sortByBacklogRank(tasks.filter((t) => t.cycleId === null)),
    [tasks],
  );
  const cycleTasks = useMemo(
    () => (planning ? sortByBoardRank(tasks.filter((t) => t.cycleId === planning.id)) : []),
    [planning, tasks],
  );

  const groups = useMemo(() => {
    if (groupBy === "none") return [{ key: "all", label: null as string | null, tasks: backlog }];
    const map = new Map<string, { label: string; tasks: TaskCard[] }>();
    for (const task of backlog) {
      const project = projectById.get(task.projectId);
      const key = groupBy === "project" ? task.projectId : (project?.clientId ?? "none");
      const label =
        groupBy === "project"
          ? (project?.name ?? "Unknown project")
          : (project?.clientId ? (clientById.get(project.clientId)?.name ?? "Client") : "No client");
      const group = map.get(key) ?? { label, tasks: [] };
      group.tasks.push(task);
      map.set(key, group);
    }
    return [...map.entries()]
      .sort((a, b) => a[1].label.localeCompare(b[1].label))
      .map(([key, g]) => ({ key, label: g.label, tasks: g.tasks }));
  }, [backlog, clientById, groupBy, projectById]);

  const stripFor = (task: TaskCard) => {
    const project = projectById.get(task.projectId);
    const client = project?.clientId ? clientById.get(project.clientId) : undefined;
    return client?.brandColor ?? project?.color ?? "#8b5cf6";
  };
  const people = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);

  const selectedTasks = backlog.filter((t) => selected.has(t.id)).concat(cycleTasks.filter((t) => selected.has(t.id)));

  const toggle = (task: TaskCard, event: MouseEvent, list: TaskCard[]) => {
    const index = list.findIndex((t) => t.id === task.id);
    setSelected((prev) => {
      const next = new Set(prev);
      if (event.shiftKey && lastIndex.current !== null) {
        const [from, to] = index < lastIndex.current ? [index, lastIndex.current] : [lastIndex.current, index];
        for (let i = from; i <= to; i += 1) next.add(list[i].id);
      } else if (next.has(task.id)) next.delete(task.id);
      else next.add(task.id);
      return next;
    });
    lastIndex.current = index;
  };

  const onDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as { task?: TaskCard } | undefined;
    setActiveTask(data?.task ?? null);
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    const data = active.data.current as { zone?: string; task?: TaskCard } | undefined;
    const task = data?.task;
    if (!over || !task) return;
    const overData = over.data.current as { zone?: string; task?: TaskCard } | undefined;
    const overId = String(over.id);
    const toCycle = overData?.zone === "cycle" || overId === "cycle-drop" || cycleTasks.some((t) => t.id === overId);
    const toBacklog = overData?.zone === "backlog" || overId === "backlog-drop" || backlog.some((t) => t.id === overId);

    if (toCycle && planning) {
      if (task.cycleId !== planning.id) void updateTask(task, { cycleId: planning.id });
      return;
    }
    if (toBacklog) {
      const column = backlog.filter((t) => t.id !== task.id);
      let index = column.length;
      if (overData?.task) {
        const overIndex = column.findIndex((t) => t.id === overData.task?.id);
        if (overIndex >= 0) {
          const moved = active.rect.current.translated;
          const below = moved ? moved.top + moved.height / 2 > over.rect.top + over.rect.height / 2 : false;
          index = below ? overIndex + 1 : overIndex;
        }
      }
      const same = data.zone === "backlog" && task.cycleId === null;
      if (same) {
        const original = backlog.findIndex((t) => t.id === task.id);
        if (original === index) return;
      }
      void reorderBacklog({
        task,
        columnTasks: column,
        toIndex: index,
        alsoPatch: task.cycleId === null ? undefined : { cycleId: null },
      });
    }
  };

  const dumpIdea = async () => {
    const title = idea.trim();
    if (!title || !defaultProject || !ideasStatus) return;
    const column = backlog;
    const plan = planBacklogInsert(
      column.map((t) => ({ id: t.id, backlogRank: t.backlogRank })),
      column.length,
    );
    const card = await createTask({
      projectId: defaultProject.id,
      title,
      statusId: ideasStatus.id,
      backlogRank: plan.rank,
    });
    if (card) setIdea("");
  };

  const loading = metaLoading || tasksLoading;
  const error = metaError ?? tasksError;
  const sortable = groupBy === "none";

  if (loading) {
    return (
      <div className="flex items-center gap-2 pt-10 text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" /> Loading backlog
      </div>
    );
  }
  if (error) {
    return <p className="pt-10 text-sm text-destructive">{error.message}</p>;
  }

  return (
    <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Backlog</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Rank what is not in a cycle, then drag it into the week.
            </p>
          </div>
          <OptionSelect
            aria-label="Group by"
            className="h-10 w-44 rounded-xl"
            value={groupBy}
            onValueChange={(value) => setGroupBy((value as GroupBy) ?? "none")}
            options={[
              { value: "none", label: "Flat list" },
              { value: "project", label: "By project" },
              { value: "client", label: "By client" },
            ]}
          />
        </header>

        <CyclePanel
          cycle={planning}
          tasks={cycleTasks}
          team={team}
          today={today}
          selected={selected}
          onToggle={(task, event) => toggle(task, event, cycleTasks)}
          onOpen={openTask}
          stripFor={stripFor}
          assigneeOf={(task) => (task.assigneeId ? people.get(task.assigneeId) : undefined)}
          statusName={(task) => statusById.get(task.statusId)?.name ?? ""}
          isDone={(task) => statusById.get(task.statusId)?.category === "done"}
        />

        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <ListTodo className="size-4 text-muted-foreground" />
            <h2 className="text-base font-semibold">Ranked backlog</h2>
            <span className="text-xs tabular-nums text-muted-foreground">{backlog.length}</span>
            {backlog.length > 0 ? (
              <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                <Checkbox
                  checked={backlog.length > 0 && backlog.every((t) => selected.has(t.id))}
                  onCheckedChange={(checked) =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (checked === true) backlog.forEach((t) => next.add(t.id));
                      else backlog.forEach((t) => next.delete(t.id));
                      return next;
                    })
                  }
                />
                Select all
              </label>
            ) : null}
          </div>

          {selected.size > 0 ? (
            <BulkBar
              count={selected.size}
              cycles={meta.cycles.filter((c) => c.status !== "completed")}
              planningId={planning?.id ?? null}
              labels={meta.labels}
              team={team}
              onMove={(cycleId) => {
                void bulkPatch([...selected], { cycleId }, cycleId ? "Moved" : "Returned");
                setSelected(new Set());
              }}
              onAssign={(assigneeId) => void bulkPatch([...selected], { assigneeId }, "Assigned")}
              onPriority={(priority) => void bulkPatch([...selected], { priority }, "Updated")}
              onLabel={(labelId) => void bulkAddLabel([...selected], labelId)}
              onDelete={() => {
                void bulkDelete(selectedTasks);
                setSelected(new Set());
              }}
              onClear={() => setSelected(new Set())}
            />
          ) : null}

          <BacklogDrop>
            {backlog.length === 0 ? (
              <p className="px-2 py-8 text-center text-sm text-muted-foreground">
                Nothing in the backlog. Dump an idea below, or move a cycle task back here.
              </p>
            ) : (
              groups.map((group) => (
                <div key={group.key} className="space-y-1">
                  {group.label ? (
                    <h3 className="px-2 pt-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      {group.label}
                    </h3>
                  ) : null}
                  <SortableContext items={group.tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                    {group.tasks.map((task) => (
                      <BacklogRow
                        key={task.id}
                        task={task}
                        selected={selected.has(task.id)}
                        onToggle={(event) => toggle(task, event, group.tasks)}
                        onOpen={() => openTask(task.key)}
                        sortable={sortable}
                        stripColor={stripFor(task)}
                        assignee={task.assigneeId ? people.get(task.assigneeId) : undefined}
                        team={team}
                        today={today}
                        isDone={statusById.get(task.statusId)?.category === "done"}
                        statusName={statusById.get(task.statusId)?.name ?? ""}
                      />
                    ))}
                  </SortableContext>
                </div>
              ))
            )}
          </BacklogDrop>
        </section>

        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <div className="mb-2 flex items-center gap-2">
            <Lightbulb className="size-4 text-muted-foreground" />
            <h2 className="text-base font-semibold">Dump an idea</h2>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void dumpIdea();
            }}
          >
            <Input
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void dumpIdea();
                }
              }}
              placeholder={
                defaultProject && ideasStatus
                  ? `Goes into ${defaultProject.name} as Ideas`
                  : "Need a project and an Ideas column first"
              }
              disabled={!defaultProject || !ideasStatus}
            />
            <Button type="submit" disabled={!idea.trim() || !defaultProject || !ideasStatus} className="rounded-xl">
              Add
            </Button>
          </form>
        </section>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeTask ? (
          <div className="rounded-xl bg-card px-3 py-2 text-sm font-semibold shadow-md ring-1 ring-border">
            {activeTask.key} · {activeTask.title}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function BacklogDrop({ children }: { children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: "backlog-drop", data: { zone: "backlog" } });
  return (
    <div ref={setNodeRef} className={cn("overflow-x-auto", isOver && "rounded-xl bg-primary/5")}>
      {children}
    </div>
  );
}

function BulkBar({
  count,
  cycles,
  planningId,
  labels,
  team,
  onMove,
  onAssign,
  onPriority,
  onLabel,
  onDelete,
  onClear,
}: {
  count: number;
  cycles: { id: string; name: string }[];
  planningId: string | null;
  labels: { id: string; name: string; color: string }[];
  team: { id: string; full_name: string }[];
  onMove: (cycleId: string | null) => void;
  onAssign: (assigneeId: string | null) => void;
  onPriority: (priority: TaskPriority) => void;
  onLabel: (labelId: string) => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-muted/70 px-3 py-2 text-sm">
      <span className="font-semibold tabular-nums">{count} selected</span>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>Move to cycle</DropdownMenuTrigger>
        <DropdownMenuContent>
          {cycles.map((c) => (
            <DropdownMenuItem key={c.id} onClick={() => onMove(c.id)}>
              {c.name}
              {c.id === planningId ? " (this week)" : ""}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onMove(null)}>Back to backlog</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>Assign</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={() => onAssign(null)}>Unassigned</DropdownMenuItem>
          {team.map((m) => (
            <DropdownMenuItem key={m.id} onClick={() => onAssign(m.id)}>
              {m.full_name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>Priority</DropdownMenuTrigger>
        <DropdownMenuContent>
          {PRIORITY_KEYS.map((key) => (
            <DropdownMenuItem key={key} onClick={() => onPriority(key)}>
              {PRIORITIES[key].label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {labels.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>Label</DropdownMenuTrigger>
          <DropdownMenuContent>
            {labels.map((l) => (
              <DropdownMenuItem key={l.id} onClick={() => onLabel(l.id)}>
                <span className="size-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                {l.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <Button variant="destructive" size="sm" onClick={onDelete}>
        Delete
      </Button>
      <Button variant="ghost" size="sm" onClick={onClear}>
        Clear
      </Button>
    </div>
  );
}
