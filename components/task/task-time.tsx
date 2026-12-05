"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PlayTimerButton } from "@/components/time/timer-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDuration as formatHours, parseDuration } from "@/lib/duration";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useActiveTimer, useElapsed } from "@/lib/hooks/use-timer";
import { useToday } from "@/lib/hooks/use-today";
import { showXp } from "@/lib/fun";
import { addManualLog, deleteTimeLog, fetchTimeLogs } from "@/lib/queries/time";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard } from "@/lib/types";
import { formatElapsed } from "@/lib/utils/dates";

export function TaskTime({ task }: { task: TaskCard }) {
  const { workspace, me, team } = useIdentity();
  const today = useToday();
  const queryClient = useQueryClient();
  const { data: timer } = useActiveTimer();
  const elapsed = useElapsed(timer?.startedAt ?? null);
  const running = timer?.taskId === task.id;
  const [date, setDate] = useState(today);
  const [duration, setDuration] = useState("");
  const [note, setNote] = useState("");

  const logsQuery = useQuery({
    queryKey: queryKeys.timeLogsTask(task.id),
    queryFn: () => fetchTimeLogs(getBrowserSupabase(), workspace.id, { taskId: task.id }),
  });
  const logs = logsQuery.data ?? [];
  const total = logs.reduce((sum, log) => sum + log.minutes, 0);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.timeLogsTask(task.id) }),
      queryClient.invalidateQueries({ queryKey: ["time-logs"] }),
    ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2">
        <div className="flex items-center gap-2">
          <PlayTimerButton taskId={task.id} taskKey={task.key} />
          <p className="text-sm font-semibold">
            {running ? `Running · ${formatElapsed(elapsed)}` : "Start a timer on this task"}
          </p>
        </div>
        <p className="text-sm font-extrabold tabular-nums">{total ? `${formatHours(total)} logged` : "No hours yet"}</p>
      </div>

      <form
        className="grid gap-2 sm:grid-cols-[8rem_8rem_1fr_auto] sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!me) {
            toast("Pick who you are first");
            return;
          }
          const minutes = parseDuration(duration);
          if (minutes === null || minutes < 1) {
            toast("Enter a duration like 45m or 1h 30m");
            return;
          }
          try {
            await addManualLog(getBrowserSupabase(), {
              workspaceId: workspace.id,
              userId: me.id,
              taskId: task.id,
              date,
              minutes,
              note: note.trim() || null,
            });
            setDuration("");
            setNote("");
            await refresh();
            toast.success("Hours added");
            showXp(2);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Couldn't add hours");
          }
        }}
      >
        <label className="grid gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Date</span>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value || today)} />
        </label>
        <label className="grid gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Duration</span>
          <Input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="1h 30m" />
        </label>
        <label className="grid gap-1">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Note</span>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
        </label>
        <Button type="submit">Add</Button>
      </form>

      {logs.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing logged on this task yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {logs.map((log) => {
            const person = team.find((m) => m.id === log.userId);
            return (
              <li key={log.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {formatHours(log.minutes)}
                    <span className="ml-2 font-medium text-muted-foreground">{person?.full_name ?? "Someone"}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {format(parseISO(log.date), "d MMM")} · {log.source === "timer" ? "Timer" : "Manual"}
                    {log.note ? ` · ${log.note}` : ""}
                  </p>
                </div>
                {me?.id === log.userId ? (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    aria-label="Delete time log"
                    onClick={async () => {
                      try {
                        await deleteTimeLog(getBrowserSupabase(), log.id);
                        await refresh();
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Couldn't delete");
                      }
                    }}
                  >
                    <Trash2 />
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
