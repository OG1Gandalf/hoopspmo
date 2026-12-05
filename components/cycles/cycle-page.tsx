"use client";

import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Ban, Check, LoaderCircle, PartyPopper, Plus, Rocket } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import {
  capacityHours,
  committedHours,
  cycleProgress,
  daysLeft,
  defaultCycleRange,
  formatHours,
  burndownSeries,
  nameForRange,
  pickPlanningCycle,
  unfinishedTasks,
} from "@/lib/cycle";
import { useCycleActions } from "@/lib/hooks/use-cycle-actions";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { fetchBlockedTaskIds, fetchLoggedMinutes, type CompleteDest } from "@/lib/queries/cycles";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Cycle, CycleReport, TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BurndownChart, VelocityChart } from "./burndown-chart";

export function CyclePage() {
  const { workspace, team } = useIdentity();
  const { meta, isLoading: metaLoading, error: metaError } = useWorkspaceMeta();
  const { tasks, isLoading: tasksLoading, error: tasksError } = useTasks();
  const { statusById, projectById } = useLookups();
  const { addCycle, startCycle, saveGoal, finishCycle } = useCycleActions();
  const { openTask } = useOpenTask();
  const today = useToday();
  const [selectedId, setSelectedId] = useState<string | "planning">("planning");
  const [createOpen, setCreateOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [dest, setDest] = useState<CompleteDest>("next");
  const [celebration, setCelebration] = useState<{ cycle: Cycle; report: CycleReport } | null>(null);
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [goalFor, setGoalFor] = useState(selectedId);
  if (goalFor !== selectedId) {
    setGoalFor(selectedId);
    setGoalDraft(null);
  }

  const planning = pickPlanningCycle(meta.cycles);
  const selected: Cycle | null =
    selectedId === "planning" ? planning : (meta.cycles.find((c) => c.id === selectedId) ?? planning);

  const cycleTasks = useMemo(
    () => (selected ? tasks.filter((t) => t.cycleId === selected.id) : []),
    [selected, tasks],
  );
  const progress = cycleProgress(cycleTasks, statusById);
  const unfinished = unfinishedTasks(cycleTasks, statusById);
  const series = selected ? burndownSeries(selected, cycleTasks, today) : [];
  const people = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);

  const hoursQuery = useQuery({
    queryKey: selected ? queryKeys.timeLogs(workspace.id, selected.startDate, selected.endDate) : ["time-logs", "none"],
    queryFn: () => fetchLoggedMinutes(getBrowserSupabase(), workspace.id, selected!.startDate, selected!.endDate),
    enabled: Boolean(selected),
  });
  const blockedQuery = useQuery({
    queryKey: selected ? queryKeys.blockers(workspace.id, selected.id) : ["blockers", "none"],
    queryFn: () => fetchBlockedTaskIds(getBrowserSupabase(), cycleTasks.map((t) => t.id)),
    enabled: Boolean(selected) && cycleTasks.length > 0,
  });
  const blockedIds = new Set(blockedQuery.data ?? []);
  const blocked = cycleTasks.filter((t) => blockedIds.has(t.id));

  const completedCycles = meta.cycles
    .filter((c) => c.status === "completed")
    .sort((a, b) => b.endDate.localeCompare(a.endDate));
  const velocity = [...completedCycles].reverse().slice(-8).map((c) => ({
    id: c.id,
    label: c.name.replace(/^Week\s+/, "W").split(" · ")[0] ?? c.name,
    value: c.report?.completed ?? tasks.filter((t) => t.cycleId === c.id && statusById.get(t.statusId)?.category === "done").length,
  }));

  const loading = metaLoading || tasksLoading;
  const error = metaError ?? tasksError;
  const goalValue = goalDraft ?? selected?.goal ?? "";
  const activeExists = meta.cycles.some((c) => c.status === "active");

  if (loading) {
    return (
      <div className="flex items-center gap-2 pt-10 text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" /> Loading cycles
      </div>
    );
  }
  if (error) return <p className="pt-10 text-sm text-destructive">{error.message}</p>;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Weekly Cycle</h1>
          <p className="mt-1 text-sm text-muted-foreground">One active week at a time. Complete it by hand when you are done.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OptionSelect
            aria-label="Cycle"
            className="h-10 min-w-52 rounded-xl"
            value={selected?.id ?? null}
            onValueChange={(id) => setSelectedId(id ?? "planning")}
            options={meta.cycles.map((c) => ({
              value: c.id,
              label: `${c.name}${c.status === "completed" ? " (done)" : c.status === "active" ? " (active)" : ""}`,
            }))}
          />
          <Button variant="outline" className="h-10 rounded-xl" onClick={() => setCreateOpen(true)}>
            <Plus /> New cycle
          </Button>
        </div>
      </header>

      {!selected ? (
        <EmptyCycles onCreate={() => setCreateOpen(true)} />
      ) : (
        <>
          <section className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-2xl bg-card p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {selected.status === "active" ? "Active" : selected.status === "planned" ? "Planned" : "Completed"}
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight">{selected.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {format(parseISO(selected.startDate), "d MMM")} – {format(parseISO(selected.endDate), "d MMM")}
                {selected.status !== "completed"
                  ? ` · ${daysLeft(selected.endDate, today)} day${daysLeft(selected.endDate, today) === 1 ? "" : "s"} left`
                  : selected.completedAt
                    ? ` · finished ${format(parseISO(selected.completedAt), "d MMM")}`
                    : null}
              </p>
              <label className="mt-4 block text-xs font-bold uppercase tracking-wide text-muted-foreground">Goal</label>
              <Textarea
                value={goalValue}
                onChange={(e) => setGoalDraft(e.target.value)}
                onBlur={() => {
                  if (goalDraft === null || !selected) return;
                  const next = goalDraft.trim() || null;
                  if (next !== selected.goal) void saveGoal(selected, next);
                  setGoalDraft(null);
                }}
                placeholder="What does this week need to ship?"
                className="mt-1 min-h-20"
                disabled={selected.status === "completed"}
              />
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium">
                    {progress.done} of {progress.total} done
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                  />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {selected.status === "planned" ? (
                  <Button
                    className="rounded-xl"
                    disabled={activeExists}
                    title={activeExists ? "Complete the active cycle first" : undefined}
                    onClick={() => void startCycle(selected)}
                  >
                    Start cycle
                  </Button>
                ) : null}
                {selected.status === "active" ? (
                  <Button className="rounded-xl" onClick={() => setCompleteOpen(true)}>
                    <Check /> Complete cycle
                  </Button>
                ) : null}
                <Button variant="outline" nativeButton={false} render={<Link href="/backlog" />} className="rounded-xl">
                  Plan in backlog
                </Button>
              </div>
            </div>
            <div className="rounded-2xl bg-card p-5 shadow-xs">
              <h3 className="text-sm font-semibold">Burndown</h3>
              <p className="mb-2 text-xs text-muted-foreground">Remaining tasks vs a straight line to zero.</p>
              <BurndownChart series={series} />
            </div>
          </section>

          <section className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl bg-card p-5 shadow-xs">
              <h3 className="text-sm font-semibold">Load per person</h3>
              <p className="mb-3 text-xs text-muted-foreground">{formatHours(capacityHours(1))} each this week.</p>
              <ul className="space-y-3">
                {team.map((person) => {
                  const mine = cycleTasks.filter((t) => t.assigneeId === person.id);
                  const hours = committedHours(mine);
                  const cap = capacityHours(1);
                  const done = mine.filter((t) => statusById.get(t.statusId)?.category === "done").length;
                  return (
                    <li key={person.id}>
                      <div className="mb-1 flex items-center gap-2 text-sm">
                        <PersonAvatar person={person} size="sm" />
                        <span className="font-medium">{person.full_name}</span>
                        <span className="ml-auto tabular-nums text-muted-foreground">
                          {done}/{mine.length} · {formatHours(hours)}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full", hours > cap ? "bg-hot" : "bg-primary")}
                          style={{ width: `${Math.min(100, cap ? (hours / cap) * 100 : 0)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
                {cycleTasks.some((t) => !t.assigneeId) ? (
                  <li className="text-xs text-muted-foreground">
                    {cycleTasks.filter((t) => !t.assigneeId).length} unassigned ·{" "}
                    {formatHours(committedHours(cycleTasks.filter((t) => !t.assigneeId)))}
                  </li>
                ) : null}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                Logged this week: {formatHours(Object.values(hoursQuery.data ?? {}).reduce((s, n) => s + n, 0) / 60)}
              </p>
            </div>
            <div className="rounded-2xl bg-card p-5 shadow-xs">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Ban className="size-4 text-muted-foreground" />
                Blocked
              </h3>
              {blocked.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">Nothing in this cycle is blocked.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {blocked.map((task) => (
                    <li key={task.id}>
                      <button type="button" className="text-sm font-medium hover:underline" onClick={() => openTask(task.key)}>
                        {task.key} · {task.title}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="mt-5 text-sm font-semibold">Tasks</h3>
              {cycleTasks.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  Empty. Drag work in from the <Link href="/backlog" className="underline">backlog</Link>.
                </p>
              ) : (
                <ul className="mt-2 max-h-64 space-y-1 overflow-auto">
                  {cycleTasks.map((task) => (
                    <CycleTaskLine key={task.id} task={task} projectKey={projectById.get(task.projectId)?.key ?? "?"} onOpen={openTask} done={statusById.get(task.statusId)?.category === "done"} />
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-card p-5 shadow-xs">
            <h3 className="text-sm font-semibold">History & velocity</h3>
            <p className="mb-3 text-xs text-muted-foreground">Completed tasks per finished cycle.</p>
            <VelocityChart points={velocity} />
            {completedCycles.length === 0 ? null : (
              <ul className="mt-4 divide-y divide-border">
                {completedCycles.map((c) => {
                  const report = c.report;
                  const total = (report?.completed ?? 0) + (report?.unfinished ?? 0);
                  const pct = total ? Math.round(((report?.completed ?? 0) / total) * 100) : 0;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className="flex w-full flex-wrap items-center gap-2 py-2 text-left text-sm hover:bg-muted/40"
                        onClick={() => setSelectedId(c.id)}
                      >
                        <span className="font-medium">{c.name}</span>
                        <span className="text-muted-foreground">
                          {report ? `${pct}% · ${report.completed} shipped · ${formatHours(report.hoursLogged)}` : "No saved report"}
                        </span>
                        {report?.goalMet ? (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">Goal met</span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <CreateCycleDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultRange={defaultCycleRange(meta.cycles, today, workspace.week_starts_on)}
        weekStartsOn={workspace.week_starts_on}
        onCreate={async (input) => {
          const id = await addCycle(input);
          if (id) {
            setSelectedId(id);
            setCreateOpen(false);
          }
        }}
      />

      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Complete this cycle?</DialogTitle>
            <DialogDescription>
              {unfinished.length === 0
                ? "Everything in this week is done."
                : `${unfinished.length} unfinished task${unfinished.length === 1 ? "" : "s"} will move.`}
            </DialogDescription>
          </DialogHeader>
          {unfinished.length > 0 ? (
            <div className="space-y-2">
              <ul className="max-h-32 overflow-auto text-sm">
                {unfinished.map((t) => (
                  <li key={t.id} className="truncate text-muted-foreground">
                    {t.key} · {t.title}
                  </li>
                ))}
              </ul>
              <OptionSelect
                aria-label="Move unfinished to"
                value={dest}
                onValueChange={(value) => setDest((value as CompleteDest) ?? "next")}
                options={[
                  { value: "next", label: "Next cycle (default)" },
                  { value: "backlog", label: "Backlog" },
                ]}
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!selected) return;
                const report = await finishCycle({ cycle: selected, dest, tasks: cycleTasks, statusById });
                if (report) {
                  setCompleteOpen(false);
                  setCelebration({ cycle: selected, report });
                }
              }}
            >
              Complete week
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(celebration)} onOpenChange={(open) => !open && setCelebration(null)}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          {celebration ? (
            <>
              <DialogHeader>
                <div className="mb-2 grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
                  <PartyPopper className="size-6" />
                </div>
                <DialogTitle>Week shipped</DialogTitle>
                <DialogDescription>{celebration.cycle.name}</DialogDescription>
              </DialogHeader>
              <ul className="space-y-2 text-sm">
                <li>
                  <span className="font-semibold">{celebration.report.completed}</span> shipped
                  {celebration.report.unfinished ? ` · ${celebration.report.unfinished} rolled over` : ""}
                </li>
                <li>{formatHours(celebration.report.hoursLogged)} logged</li>
                {celebration.report.topContributorId && people.get(celebration.report.topContributorId) ? (
                  <li className="flex items-center gap-2">
                    Top contributor
                    <PersonAvatar person={people.get(celebration.report.topContributorId)!} size="sm" />
                    {people.get(celebration.report.topContributorId)?.full_name}
                  </li>
                ) : null}
                {celebration.report.goalMet ? (
                  <li className="font-semibold text-primary">Goal met · streak kept</li>
                ) : celebration.cycle.goal ? (
                  <li className="text-muted-foreground">Goal not fully met — leftover work moved on.</li>
                ) : null}
              </ul>
              <DialogFooter>
                <Button onClick={() => setCelebration(null)}>Nice</Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CycleTaskLine({
  task,
  onOpen,
  done,
}: {
  task: TaskCard;
  projectKey: string;
  onOpen: (key: string) => void;
  done: boolean;
}) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(task.key)} className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left text-sm hover:bg-muted/60">
        <span className={cn("font-semibold tabular-nums text-muted-foreground", done && "line-through")}>{task.key}</span>
        <span className={cn("truncate", done && "text-muted-foreground line-through")}>{task.title}</span>
      </button>
    </li>
  );
}

function EmptyCycles({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="rounded-2xl bg-card p-10 text-center shadow-xs">
      <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Rocket className="size-7" />
      </div>
      <h2 className="text-lg font-extrabold">No weekly cycle yet</h2>
      <p className="mt-1 text-sm text-muted-foreground">Create one, pull tasks from the backlog, then start the week.</p>
      <Button className="mt-4 rounded-xl" onClick={onCreate}>
        <Plus /> New cycle
      </Button>
    </div>
  );
}

function CreateCycleDialog({
  open,
  onOpenChange,
  defaultRange,
  weekStartsOn,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultRange: { start: string; end: string };
  weekStartsOn: number;
  onCreate: (input: { name: string; goal: string | null; startDate: string; endDate: string }) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <CreateCycleForm
          defaultRange={defaultRange}
          weekStartsOn={weekStartsOn}
          onCreate={onCreate}
          onClose={() => onOpenChange(false)}
        />
      ) : null}
    </Dialog>
  );
}

function CreateCycleForm({
  defaultRange,
  weekStartsOn,
  onCreate,
  onClose,
}: {
  defaultRange: { start: string; end: string };
  weekStartsOn: number;
  onCreate: (input: { name: string; goal: string | null; startDate: string; endDate: string }) => Promise<void>;
  onClose: () => void;
}) {
  const [start, setStart] = useState(defaultRange.start);
  const [end, setEnd] = useState(defaultRange.end);
  const [name, setName] = useState(nameForRange(defaultRange.start, defaultRange.end, weekStartsOn));
  const [goal, setGoal] = useState("");
  const [namedByUser, setNamedByUser] = useState(false);

  const syncRange = (nextStart: string, nextEnd: string) => {
    setStart(nextStart);
    setEnd(nextEnd);
    if (!namedByUser) setName(nameForRange(nextStart, nextEnd, weekStartsOn));
  };

  return (
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New weekly cycle</DialogTitle>
          <DialogDescription>Named from the week number and dates. You can edit the name.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label htmlFor="cycle-name">Name</Label>
            <Input
              id="cycle-name"
              value={name}
              onChange={(e) => {
                setNamedByUser(true);
                setName(e.target.value);
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1">
              <Label htmlFor="cycle-start">Start</Label>
              <Input id="cycle-start" type="date" value={start} onChange={(e) => syncRange(e.target.value, end)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cycle-end">End</Label>
              <Input id="cycle-end" type="date" value={end} onChange={(e) => syncRange(start, e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="cycle-goal">Goal (optional)</Label>
            <Textarea id="cycle-goal" value={goal} onChange={(e) => setGoal(e.target.value)} className="min-h-16" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!name.trim() || !start || !end || start > end}
            onClick={() =>
              void onCreate({
                name: name.trim(),
                goal: goal.trim() || null,
                startDate: start,
                endDate: end,
              })
            }
          >
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
  );
}
