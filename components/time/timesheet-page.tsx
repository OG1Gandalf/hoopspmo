"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PlayTimerButton, TimerChip } from "@/components/time/timer-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { formatDuration as formatHours, parseDuration } from "@/lib/duration";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useActiveTimer, useElapsed } from "@/lib/hooks/use-timer";
import { useTasks } from "@/lib/hooks/use-workspace-data";
import { downloadCsv, slug } from "@/lib/csv";
import { showXp } from "@/lib/fun";
import { fetchTimeLogs, setTimesheetCell } from "@/lib/queries/time";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { daysOfRange, formatDuration, weekRange } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";

export function TimesheetPage() {
  const { workspace, team, me } = useIdentity();
  const today = useToday();
  const { tasks } = useTasks();
  const { openTask } = useOpenTask();
  const queryClient = useQueryClient();
  const { data: timer } = useActiveTimer();
  const elapsed = useElapsed(timer?.startedAt ?? null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [personId, setPersonId] = useState<string | null>(null);
  const [addTaskId, setAddTaskId] = useState<string | null>(null);
  const [addMinutes, setAddMinutes] = useState("");

  const base = weekRange(today, workspace.week_starts_on);
  const start = format(addDays(parseISO(base.start), weekOffset * 7), "yyyy-MM-dd");
  const end = format(addDays(parseISO(base.end), weekOffset * 7), "yyyy-MM-dd");
  const days = daysOfRange(start, end);
  const viewingId = personId ?? me?.id ?? team[0]?.id ?? "";
  const viewing = team.find((m) => m.id === viewingId);

  const logsQuery = useQuery({
    queryKey: queryKeys.timeLogsUser(workspace.id, viewingId, start, end),
    queryFn: () =>
      fetchTimeLogs(getBrowserSupabase(), workspace.id, { userId: viewingId, start, end }),
    enabled: Boolean(viewingId),
    refetchInterval: 20_000,
  });

  const logs = logsQuery.data;
  const minutes = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of logs ?? []) {
      const key = `${log.taskId}:${log.date}`;
      map.set(key, (map.get(key) ?? 0) + log.minutes);
    }
    return map;
  }, [logs]);

  const taskIds = useMemo(() => {
    const ids = new Set((logs ?? []).map((l) => l.taskId));
    if (timer && me?.id === viewingId) ids.add(timer.taskId);
    return [...ids];
  }, [logs, me?.id, timer, viewingId]);

  const rows = taskIds
    .map((id) => tasks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .sort((a, b) => a.key.localeCompare(b.key));

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["time-logs"] });

  const saveCell = async (taskId: string, date: string, minutesValue: number) => {
    try {
      await setTimesheetCell(getBrowserSupabase(), {
        workspaceId: workspace.id,
        userId: viewingId,
        taskId,
        date,
        minutes: minutesValue,
      });
      await refresh();
      if (minutesValue >= 1) showXp(2);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save hours");
    }
  };

  const totalsByDay = days.map((day) => rows.reduce((sum, task) => sum + (minutes.get(`${task.id}:${day}`) ?? 0), 0));
  const grand = totalsByDay.reduce((a, b) => a + b, 0);
  const pendingMinutes = timer && me?.id === viewingId ? Math.floor(elapsed / 60_000) : 0;

  const addable = tasks
    .filter((t) => !taskIds.includes(t.id))
    .sort((a, b) => a.key.localeCompare(b.key));

  const exportCsv = () => {
    downloadCsv(
      `timesheet-${slug(viewing?.full_name ?? "team")}-${start}`,
      ["Task key", "Title", ...days, "Total minutes"],
      rows.map((task) => {
        const cells = days.map((day) => minutes.get(`${task.id}:${day}`) ?? 0);
        return [task.key, task.title, ...cells, cells.reduce((sum, n) => sum + n, 0)];
      }),
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Time</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {format(parseISO(start), "d MMM")} – {format(parseISO(end), "d MMM")}
            {weekOffset === 0 ? " · this week" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TimerChip />
          <OptionSelect
            aria-label="Person"
            value={viewingId || null}
            onValueChange={setPersonId}
            options={team.map((m) => ({ value: m.id, label: m.full_name }))}
            className="w-44"
            size="sm"
          />
          <Button size="icon-sm" variant="outline" aria-label="Previous week" onClick={() => setWeekOffset((n) => n - 1)}>
            <ChevronLeft />
          </Button>
          {weekOffset !== 0 ? (
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setWeekOffset(0)}>
              This week
            </Button>
          ) : null}
          <Button size="icon-sm" variant="outline" aria-label="Next week" onClick={() => setWeekOffset((n) => n + 1)}>
            <ChevronRight />
          </Button>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={exportCsv} disabled={rows.length === 0}>
            <Download /> CSV
          </Button>
        </div>
      </header>

      {pendingMinutes > 0 && timer ? (
        <p className="rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold">
          Timer running{tasks.find((t) => t.id === timer.taskId) ? ` on ${tasks.find((t) => t.id === timer.taskId)?.key}` : ""} —{" "}
          {formatDuration(pendingMinutes)} not saved yet. Stop it from the chip to log the time.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-2xl bg-card shadow-xs">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="px-3 py-2.5 font-extrabold">Task</th>
              {days.map((day) => (
                <th key={day} className={cn("px-2 py-2.5 text-center font-bold", day === today && "text-primary")}>
                  <span className="block text-xs uppercase tracking-wide">{format(parseISO(day), "EEE")}</span>
                  <span className="text-xs font-semibold text-muted-foreground">{format(parseISO(day), "d")}</span>
                </th>
              ))}
              <th className="px-3 py-2.5 text-right font-extrabold">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={days.length + 2} className="px-3 py-10 text-center text-muted-foreground">
                  No hours this week. Add a row or start a timer.
                </td>
              </tr>
            ) : (
              rows.map((task) => {
                const rowTotal = days.reduce((sum, day) => sum + (minutes.get(`${task.id}:${day}`) ?? 0), 0);
                const running = timer?.taskId === task.id && me?.id === viewingId;
                return (
                  <tr key={task.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <button type="button" className="min-w-0 text-left" onClick={() => openTask(task.key)}>
                          <span className="font-extrabold tabular-nums">{task.key}</span>
                          <span className="ml-2 truncate text-muted-foreground">{task.title}</span>
                        </button>
                        {me?.id === viewingId ? <PlayTimerButton taskId={task.id} taskKey={task.key} /> : null}
                        {running ? <span className="text-[10px] font-bold uppercase tracking-wide text-primary">Live</span> : null}
                      </div>
                    </td>
                    {days.map((day) => (
                      <td key={day} className="px-1 py-1">
                        <HoursCell
                          minutes={minutes.get(`${task.id}:${day}`) ?? 0}
                          onSave={(value) => void saveCell(task.id, day, value)}
                        />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right font-extrabold tabular-nums">{rowTotal ? formatDuration(rowTotal) : "—"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr className="bg-muted/50 font-extrabold">
              <td className="px-3 py-2">Total</td>
              {totalsByDay.map((n, i) => (
                <td key={days[i]} className="px-2 py-2 text-center tabular-nums">
                  {n ? formatDuration(n) : "—"}
                </td>
              ))}
              <td className="px-3 py-2 text-right tabular-nums">{grand ? formatDuration(grand) : "—"}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <form
        className="flex flex-wrap items-end gap-2 rounded-2xl bg-card p-3 shadow-xs"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!addTaskId || !viewingId) return;
          const parsed = parseDuration(addMinutes);
          if (parsed === null || parsed < 1) {
            toast("Enter a duration like 1h 30m");
            return;
          }
          await saveCell(addTaskId, today, (minutes.get(`${addTaskId}:${today}`) ?? 0) + parsed);
          setAddTaskId(null);
          setAddMinutes("");
        }}
      >
        <label className="grid min-w-56 flex-1 gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Add hours</span>
          <OptionSelect
            aria-label="Task to log"
            value={addTaskId}
            onValueChange={setAddTaskId}
            options={addable.map((t) => ({ value: t.id, label: `${t.key} · ${t.title}` }))}
            placeholder="Pick a task"
          />
        </label>
        <label className="grid w-36 gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Duration</span>
          <Input value={addMinutes} onChange={(e) => setAddMinutes(e.target.value)} placeholder="1h 30m" />
        </label>
        <Button type="submit" disabled={!addTaskId}>
          Add to today
        </Button>
      </form>
    </div>
  );
}

function HoursCell({ minutes, onSave }: { minutes: number; onSave: (minutes: number) => void }) {
  const shown = minutes > 0 ? formatHours(minutes) : "";
  const [text, setText] = useState(shown);
  const [seen, setSeen] = useState(minutes);
  const committed = useRef<string | null>(null);
  if (seen !== minutes) {
    setSeen(minutes);
    setText(shown);
  }

  const commit = () => {
    if (committed.current === text) return;
    committed.current = text;
    if (text.trim() === "") {
      if (minutes !== 0) onSave(0);
      return;
    }
    const parsed = parseDuration(text);
    if (parsed === null) {
      toast("Use 1h 30m or 90");
      setText(shown);
      committed.current = null;
      return;
    }
    if (parsed !== minutes) onSave(parsed);
  };

  return (
    <Input
      value={text}
      onChange={(e) => {
        committed.current = null;
        setText(e.target.value);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          commit();
          e.currentTarget.blur();
        }
        if (e.key === "Escape") setText(shown);
      }}
      aria-label="Hours"
      className="h-8 w-full min-w-[4.5rem] text-center tabular-nums"
    />
  );
}
