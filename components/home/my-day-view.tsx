"use client";

import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { useIdentity } from "@/components/identity/identity-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { fetchDailyPlan } from "@/lib/queries/plans";
import { fetchStandupsForDate } from "@/lib/queries/standups";
import { fetchTimeLogs } from "@/lib/queries/time";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { greetingFor, nowInTimeZone, weekRange } from "@/lib/utils/dates";
import { DailyPlanCard } from "./daily-plan";
import { MyTasks } from "./my-tasks";
import { StandupCard } from "./standup-card";
import { TeamPulse } from "./team-pulse";
import { ThisWeek } from "./this-week";

export function MyDayView() {
  const { me, team, workspace, myWorkspaces, ready } = useIdentity();
  const today = useToday();
  const { hour } = nowInTimeZone(workspace.timezone);
  const { meta } = useWorkspaceMeta();
  const { tasks, isLoading: tasksLoading } = useTasks();
  const { statusById } = useLookups();
  const week = weekRange(today, workspace.week_starts_on);

  const standupsQuery = useQuery({
    queryKey: queryKeys.standups(workspace.id, today),
    queryFn: () => fetchStandupsForDate(getBrowserSupabase(), workspace.id, today),
  });
  const planQuery = useQuery({
    queryKey: queryKeys.plan(workspace.id, me?.id ?? "", today),
    queryFn: () => fetchDailyPlan(getBrowserSupabase(), workspace.id, me!.id, today),
    enabled: Boolean(me),
  });
  const logsQuery = useQuery({
    queryKey: queryKeys.timeLogsUser(workspace.id, me?.id ?? "", week.start, week.end),
    queryFn: () => fetchTimeLogs(getBrowserSupabase(), workspace.id, { userId: me!.id, start: week.start, end: week.end }),
    enabled: Boolean(me),
  });

  if (!ready || !me || tasksLoading) return <MyDaySkeleton />;

  const greeting = greetingFor(hour);
  const myTasks = tasks.filter((t) => t.assigneeId === me.id);
  const standupUserIds = (standupsQuery.data ?? []).map((s) => s.userId);
  const myStandup = (standupsQuery.data ?? []).find((s) => s.userId === me.id) ?? null;
  const myMinutes = (logsQuery.data ?? []).reduce((sum, log) => sum + log.minutes, 0);

  const active = meta.cycles.find((c) => c.status === "active") ?? null;
  const cycleTasks = active ? tasks.filter((t) => t.cycleId === active.id) : [];
  const cycle = active
    ? {
        id: active.id,
        name: active.name,
        goal: active.goal,
        endDate: active.endDate,
        total: cycleTasks.length,
        done: cycleTasks.filter((t) => statusById.get(t.statusId)?.category === "done").length,
      }
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">
            {greeting.text}, {me.full_name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            {workspace.name} · {format(parseISO(today), "EEEE, d MMMM")}
          </p>
        </div>
        <p className="rounded-full bg-card px-3.5 py-1.5 text-sm font-bold shadow-xs ring-1 ring-border" title="Consecutive days with a standup">
          {me.current_streak}-day streak
        </p>
      </header>

      {meta.projects.length === 0 && myWorkspaces.length > 1 ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-xs">
          You&apos;re viewing <span className="font-semibold text-foreground">{workspace.name}</span>, which has no projects yet. Your other teams ({myWorkspaces.length - 1}) and projects are safe — use the team switcher in the top bar to switch back anytime.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <StandupCard posted={myStandup} tasks={tasks} planItems={planQuery.data?.items ?? []} />
          <DailyPlanCard plan={planQuery.data ?? null} tasks={tasks} myTasks={myTasks} />
          <section aria-labelledby="my-tasks-heading" className="space-y-3">
            <h2 id="my-tasks-heading" className="text-lg font-extrabold">
              My tasks
            </h2>
            <MyTasks tasks={myTasks} today={today} activeCycleId={cycle?.id ?? null} />
          </section>
        </div>
        <div className="space-y-6">
          <ThisWeek cycle={cycle} today={today} myMinutes={myMinutes} />
          <TeamPulse team={team} standupUserIds={standupUserIds} />
        </div>
      </div>
    </div>
  );
}

export function MyDaySkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-24 rounded-xl" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
        <div className="space-y-6">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
