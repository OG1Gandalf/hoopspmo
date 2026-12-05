"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight, Printer, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PlatformIcon } from "@/components/glyphs";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import { Skeleton } from "@/components/ui/skeleton";
import { PLATFORMS } from "@/lib/domain";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { PLATFORM_KEYS, type Platform, type TaskCard, type TaskType } from "@/lib/types";
import { daysOfRange } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";

const CONTENT_TYPES: TaskType[] = ["reel", "post", "carousel", "story", "ad_campaign"];
const UNSCHEDULED = "unscheduled";
type View = "month" | "week";

export function ContentCalendar() {
  const { workspace } = useIdentity();
  const today = useToday();
  const { tasks, isLoading } = useTasks();
  const { meta } = useWorkspaceMeta();
  const { statusById, clientById, projectById } = useLookups();
  const { updateTask } = useTaskActions();
  const { openTask } = useOpenTask();

  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [clientView, setClientView] = useState(false);
  const [dragging, setDragging] = useState<TaskCard | null>(null);

  const weekStartsOn = workspace.week_starts_on as 0 | 1 | 2 | 3 | 4 | 5 | 6;
  const focusDay = anchor ?? today;
  const focus = parseISO(focusDay);
  const activeClients = meta.clients.filter((c) => !c.isArchived);
  const viewClientId = clientView ? (clientId ?? activeClients[0]?.id ?? null) : clientId;
  const viewClient = viewClientId ? clientById.get(viewClientId) : undefined;
  const effectiveView: View = clientView ? "month" : view;

  const days = useMemo(() => {
    const date = parseISO(focusDay);
    const start = effectiveView === "month" ? startOfWeek(startOfMonth(date), { weekStartsOn }) : startOfWeek(date, { weekStartsOn });
    const end = effectiveView === "month" ? endOfWeek(endOfMonth(date), { weekStartsOn }) : endOfWeek(date, { weekStartsOn });
    return daysOfRange(format(start, "yyyy-MM-dd"), format(end, "yyyy-MM-dd"));
  }, [effectiveView, focusDay, weekStartsOn]);

  const clientOf = (task: TaskCard) => projectById.get(task.projectId)?.clientId ?? null;
  const colorOf = (task: TaskCard) => {
    const project = projectById.get(task.projectId);
    const client = project?.clientId ? clientById.get(project.clientId) : undefined;
    return client?.brandColor ?? project?.color ?? "#94A3B8";
  };

  const visible = tasks.filter(
    (t) => (!viewClientId || clientOf(t) === viewClientId) && (!platform || t.platform === platform),
  );
  const byDay = new Map<string, TaskCard[]>();
  for (const task of visible) {
    if (!task.publishDate) continue;
    const list = byDay.get(task.publishDate) ?? [];
    list.push(task);
    byDay.set(task.publishDate, list);
  }
  const unscheduled = visible.filter(
    (t) => !t.publishDate && CONTENT_TYPES.includes(t.type) && statusById.get(t.statusId)?.category !== "done",
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const onDragStart = (event: DragStartEvent) => {
    setDragging(tasks.find((t) => t.id === event.active.id) ?? null);
  };
  const onDragEnd = (event: DragEndEvent) => {
    setDragging(null);
    const task = tasks.find((t) => t.id === event.active.id);
    const target = event.over?.id;
    if (!task || typeof target !== "string") return;
    const publishDate = target === UNSCHEDULED ? null : target;
    if (publishDate === task.publishDate) return;
    void updateTask(task, { publishDate });
  };

  const shift = (step: number) => {
    const next = effectiveView === "month" ? addMonths(focus, step) : addWeeks(focus, step);
    setAnchor(format(next, "yyyy-MM-dd"));
  };

  const title = effectiveView === "month" ? format(focus, "MMMM yyyy") : `Week of ${format(parseISO(days[0]), "d MMM yyyy")}`;
  const weekdayLabels = days.slice(0, 7).map((d) => format(parseISO(d), "EEE"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="flex items-center gap-1.5">
          <Button size="icon-sm" variant="outline" aria-label="Previous" onClick={() => shift(-1)}>
            <ChevronLeft />
          </Button>
          <Button size="icon-sm" variant="outline" aria-label="Next" onClick={() => shift(1)}>
            <ChevronRight />
          </Button>
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setAnchor(null)}>
            Today
          </Button>
        </div>
        <h2 className="mr-auto text-lg font-extrabold">{title}</h2>

        {!clientView ? (
          <Segmented
            value={view}
            onChange={(v) => setView(v as View)}
            options={[
              { value: "month", label: "Month" },
              { value: "week", label: "Week" },
            ]}
          />
        ) : null}
        <OptionSelect
          size="sm"
          className="w-40"
          aria-label="Client"
          value={viewClientId}
          onValueChange={setClientId}
          noneLabel={clientView ? undefined : "All clients"}
          options={activeClients.map((c) => ({ value: c.id, label: c.name }))}
        />
        <OptionSelect
          size="sm"
          className="w-40"
          aria-label="Platform"
          value={platform}
          onValueChange={(v) => setPlatform(v as Platform | null)}
          noneLabel="All platforms"
          options={PLATFORM_KEYS.map((p) => ({ value: p, label: PLATFORMS[p].label }))}
        />
        <Button
          size="sm"
          variant={clientView ? "default" : "outline"}
          className="rounded-xl"
          aria-pressed={clientView}
          onClick={() => setClientView((v) => !v)}
        >
          {clientView ? <X /> : null}
          Client view
        </Button>
        {clientView ? (
          <Button size="sm" variant="primary" className="rounded-xl" onClick={() => window.print()}>
            <Printer /> Save as PDF
          </Button>
        ) : null}
      </div>

      {clientView && viewClient ? (
        <div className="flex items-center gap-3">
          <span className="size-4 rounded-full" style={{ backgroundColor: viewClient.brandColor }} aria-hidden />
          <div>
            <p className="text-xl font-extrabold">{viewClient.name}</p>
            <p className="text-sm text-muted-foreground">Content calendar · {format(focus, "MMMM yyyy")}</p>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <Skeleton className="h-[32rem] rounded-2xl" />
      ) : (
        <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
          <div className={cn("grid gap-4", !clientView && "xl:grid-cols-[1fr_16rem]")}>
            <div className="overflow-x-auto rounded-2xl bg-card p-2 shadow-xs print:shadow-none">
              <div className="grid min-w-[44rem] grid-cols-7 gap-1">
                {weekdayLabels.map((label) => (
                  <div key={label} className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {label}
                  </div>
                ))}
                {days.map((day) => (
                  <DayCell
                    key={day}
                    day={day}
                    isToday={day === today}
                    outside={effectiveView === "month" && !isSameMonth(parseISO(day), focus)}
                    tall={effectiveView === "week"}
                    readOnly={clientView}
                  >
                    {(byDay.get(day) ?? []).map((task) => (
                      <ContentChip
                        key={task.id}
                        task={task}
                        color={colorOf(task)}
                        done={statusById.get(task.statusId)?.category === "done"}
                        detailed={clientView || effectiveView === "week"}
                        readOnly={clientView}
                        onOpen={() => openTask(task.key)}
                      />
                    ))}
                  </DayCell>
                ))}
              </div>
            </div>

            {!clientView ? (
              <UnscheduledTray>
                {unscheduled.length === 0 ? (
                  <p className="px-1 text-xs text-muted-foreground">Every content task has a publish date.</p>
                ) : (
                  unscheduled.map((task) => (
                    <ContentChip
                      key={task.id}
                      task={task}
                      color={colorOf(task)}
                      done={false}
                      detailed
                      onOpen={() => openTask(task.key)}
                    />
                  ))
                )}
              </UnscheduledTray>
            ) : null}
          </div>
          <DragOverlay>
            {dragging ? <ChipBody task={dragging} color={colorOf(dragging)} done={false} detailed /> : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}

export function Segmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div role="group" className="inline-flex rounded-xl bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className="rounded-[10px] px-3 py-1 text-sm font-semibold text-muted-foreground outline-none transition-colors aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs focus-visible:ring-2 focus-visible:ring-ring"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function DayCell({
  day,
  isToday,
  outside,
  tall,
  readOnly,
  children,
}: {
  day: string;
  isToday: boolean;
  outside: boolean;
  tall: boolean;
  readOnly: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: day, disabled: readOnly });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col gap-1 rounded-xl border border-border/60 p-1.5 transition-colors",
        tall ? "min-h-64" : "min-h-28",
        outside && "bg-muted/40 print:bg-transparent",
        isOver && "border-primary bg-primary/5",
      )}
    >
      <span
        className={cn(
          "self-end rounded-full px-1.5 text-xs font-bold tabular-nums",
          outside ? "text-muted-foreground/60" : "text-muted-foreground",
          isToday && "bg-primary text-primary-foreground print:bg-transparent print:text-foreground",
        )}
      >
        {format(parseISO(day), "d")}
      </span>
      {children}
    </div>
  );
}

function UnscheduledTray({ children }: { children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: UNSCHEDULED });
  return (
    <aside
      ref={setNodeRef}
      className={cn("h-fit space-y-1.5 rounded-2xl bg-card p-3 shadow-xs transition-colors", isOver && "ring-2 ring-primary")}
    >
      <h3 className="text-sm font-extrabold">No publish date</h3>
      <p className="text-xs text-muted-foreground">Drag onto a day to schedule. Drag back here to unschedule.</p>
      <div className="space-y-1.5 pt-1">{children}</div>
    </aside>
  );
}

function ContentChip({
  task,
  color,
  done,
  detailed,
  readOnly,
  onOpen,
}: {
  task: TaskCard;
  color: string;
  done: boolean;
  detailed: boolean;
  readOnly?: boolean;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled: readOnly });
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onOpen}
      className={cn("block w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring", isDragging && "opacity-40")}
      {...(readOnly ? {} : listeners)}
      {...(readOnly ? {} : attributes)}
      aria-label={`${task.key} ${task.title}${task.publishDate ? `, publishes ${task.publishDate}` : ""}`}
    >
      <ChipBody task={task} color={color} done={done} detailed={detailed} />
    </button>
  );
}

function ChipBody({ task, color, done, detailed }: { task: TaskCard; color: string; done: boolean; detailed: boolean }) {
  return (
    <span
      className="flex items-start gap-1.5 rounded-md py-1 pl-1 pr-1.5 text-xs font-semibold"
      style={{ backgroundColor: `${color}1F` }}
    >
      <span aria-hidden className="w-[3px] self-stretch rounded-full" style={{ backgroundColor: color }} />
      {task.platform ? <PlatformIcon platform={task.platform} className="mt-0.5 size-3.5 shrink-0" /> : null}
      <span className={cn("min-w-0 flex-1", detailed ? "line-clamp-2" : "truncate", done && "text-muted-foreground line-through")}>
        {task.title}
      </span>
    </span>
  );
}
