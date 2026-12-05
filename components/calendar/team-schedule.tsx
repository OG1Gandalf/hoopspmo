"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Flag, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks } from "@/lib/hooks/use-workspace-data";
import { addPlanItem, ensureDailyPlan, fetchPlansInRange, type PlanItem } from "@/lib/queries/plans";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard, TeamMember } from "@/lib/types";
import { daysOfRange, weekRange } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";

export function TeamSchedule() {
  const { workspace, team } = useIdentity();
  const today = useToday();
  const { tasks } = useTasks();
  const { statusById } = useLookups();
  const { openTask } = useOpenTask();
  const [offset, setOffset] = useState(0);

  const base = weekRange(today, workspace.week_starts_on);
  const start = format(addDays(parseISO(base.start), offset * 7), "yyyy-MM-dd");
  const end = format(addDays(parseISO(base.end), offset * 7), "yyyy-MM-dd");
  const days = daysOfRange(start, end);

  const plansQuery = useQuery({
    queryKey: queryKeys.plansRange(workspace.id, start, end),
    queryFn: () => fetchPlansInRange(getBrowserSupabase(), workspace.id, start, end),
  });

  const itemsFor = new Map<string, PlanItem[]>();
  for (const plan of plansQuery.data ?? []) {
    itemsFor.set(`${plan.userId}:${plan.date}`, [...plan.items].sort(byTime));
  }
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const dueFor = new Map<string, TaskCard[]>();
  for (const task of tasks) {
    if (!task.assigneeId || !task.dueDate || task.dueDate < start || task.dueDate > end) continue;
    const key = `${task.assigneeId}:${task.dueDate}`;
    dueFor.set(key, [...(dueFor.get(key) ?? []), task]);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon-sm" variant="outline" aria-label="Previous week" onClick={() => setOffset((o) => o - 1)}>
          <ChevronLeft />
        </Button>
        <Button size="icon-sm" variant="outline" aria-label="Next week" onClick={() => setOffset((o) => o + 1)}>
          <ChevronRight />
        </Button>
        {offset !== 0 ? (
          <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setOffset(0)}>
            This week
          </Button>
        ) : null}
        <h2 className="text-lg font-extrabold">
          {format(parseISO(start), "d MMM")} – {format(parseISO(end), "d MMM yyyy")}
        </h2>
        <p className="ml-auto text-xs text-muted-foreground">Plan blocks from each person&apos;s day, plus tasks due. Click + to add a block.</p>
      </div>

      {plansQuery.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-card p-2 shadow-xs">
          <div className="grid min-w-[60rem] grid-cols-[10rem_repeat(7,minmax(0,1fr))] gap-1">
            <div />
            {days.map((day) => (
              <div
                key={day}
                className={cn(
                  "rounded-lg px-2 py-1 text-xs font-bold uppercase tracking-wide text-muted-foreground",
                  day === today && "bg-primary/10 text-primary",
                )}
              >
                {format(parseISO(day), "EEE d")}
              </div>
            ))}
            {team.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                days={days}
                today={today}
                itemsFor={itemsFor}
                dueFor={dueFor}
                taskById={taskById}
                isDone={(t) => statusById.get(t.statusId)?.category === "done"}
                openTask={openTask}
                openTasks={tasks.filter((t) => t.assigneeId === person.id && statusById.get(t.statusId)?.category !== "done")}
                rangeKey={queryKeys.plansRange(workspace.id, start, end)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function byTime(a: PlanItem, b: PlanItem) {
  if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
  if (a.startTime) return -1;
  if (b.startTime) return 1;
  return a.position - b.position;
}

function PersonRow({
  person,
  days,
  today,
  itemsFor,
  dueFor,
  taskById,
  isDone,
  openTask,
  openTasks,
  rangeKey,
}: {
  person: TeamMember;
  days: string[];
  today: string;
  itemsFor: Map<string, PlanItem[]>;
  dueFor: Map<string, TaskCard[]>;
  taskById: Map<string, TaskCard>;
  isDone: (task: TaskCard) => boolean;
  openTask: (key: string) => void;
  openTasks: TaskCard[];
  rangeKey: readonly unknown[];
}) {
  return (
    <>
      <div className="flex items-center gap-2 px-1 py-2">
        <PersonAvatar person={person} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{person.full_name.split(" ")[0]}</p>
          <p className="truncate text-xs text-muted-foreground">{person.role_title ?? ""}</p>
        </div>
      </div>
      {days.map((day) => {
        const items = itemsFor.get(`${person.id}:${day}`) ?? [];
        const due = dueFor.get(`${person.id}:${day}`) ?? [];
        return (
          <div
            key={day}
            className={cn(
              "group flex min-h-28 flex-col gap-1 rounded-xl border border-border/60 p-1.5",
              day === today && "border-primary/40 bg-primary/5",
            )}
          >
            {items.map((item) => {
              const task = item.taskId ? taskById.get(item.taskId) : undefined;
              const label = item.customTitle ?? task?.title ?? "Untitled";
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!task}
                  onClick={() => task && openTask(task.key)}
                  className={cn(
                    "rounded-lg bg-primary/10 px-1.5 py-1 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    item.isDone && "opacity-60",
                  )}
                >
                  {item.startTime ? (
                    <span className="block font-bold tabular-nums text-primary">
                      {item.startTime.slice(0, 5)}
                      {item.endTime ? `–${item.endTime.slice(0, 5)}` : ""}
                    </span>
                  ) : null}
                  <span className={cn("line-clamp-2 font-medium", item.isDone && "line-through")}>{label}</span>
                </button>
              );
            })}
            {due.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => openTask(task.key)}
                className={cn(
                  "flex items-start gap-1 rounded-lg border border-dashed px-1.5 py-1 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isDone(task) ? "border-done/50 text-muted-foreground line-through" : day < today ? "border-overdue/60 text-overdue" : "border-soon/60",
                )}
              >
                <Flag className="mt-0.5 size-3 shrink-0" aria-hidden />
                <span className="line-clamp-2">
                  <span className="font-bold">{task.key}</span> due
                </span>
              </button>
            ))}
            <AddBlock person={person} day={day} openTasks={openTasks} rangeKey={rangeKey} />
          </div>
        );
      })}
    </>
  );
}

function AddBlock({
  person,
  day,
  openTasks,
  rangeKey,
}: {
  person: TeamMember;
  day: string;
  openTasks: TaskCard[];
  rangeKey: readonly unknown[];
}) {
  const { workspace } = useIdentity();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setTaskId(null);
    setTitle("");
    setStartTime("");
    setEndTime("");
  };

  const save = async () => {
    if (!taskId && !title.trim()) {
      toast("Pick a task or type a title");
      return;
    }
    setSaving(true);
    try {
      const supabase = getBrowserSupabase();
      const planId = await ensureDailyPlan(supabase, workspace.id, person.id, day);
      await addPlanItem(supabase, {
        planId,
        taskId,
        customTitle: taskId ? null : title.trim(),
        startTime: startTime || null,
        endTime: endTime || null,
        position: 999,
      });
      await queryClient.invalidateQueries({ queryKey: rangeKey });
      await queryClient.invalidateQueries({ queryKey: ["plan"] });
      reset();
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't add the block");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Add a plan block for ${person.full_name} on ${format(parseISO(day), "EEEE d MMM")}`}
            className="mt-auto flex min-h-6 items-center justify-center rounded-lg text-muted-foreground/50 outline-none md:text-muted-foreground/0 transition-colors group-hover:text-muted-foreground hover:bg-muted focus-visible:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-muted-foreground"
          />
        }
      >
        <Plus className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-2">
        <p className="text-sm font-bold">
          {person.full_name.split(" ")[0]} · {format(parseISO(day), "EEE d MMM")}
        </p>
        <OptionSelect
          size="sm"
          aria-label="Task"
          value={taskId}
          onValueChange={setTaskId}
          noneLabel="Custom block"
          options={openTasks.map((t) => ({ value: t.id, label: `${t.key} ${t.title}` }))}
        />
        {!taskId ? (
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Call with client" aria-label="Block title" />
        ) : null}
        <div className="flex items-center gap-1.5">
          <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} aria-label="Start time" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} aria-label="End time" />
        </div>
        <Button size="sm" className="rounded-xl" disabled={saving} onClick={() => void save()}>
          Add block
        </Button>
      </PopoverContent>
    </Popover>
  );
}
