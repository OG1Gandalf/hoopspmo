"use client";

import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Flame } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeIcon } from "@/components/fun/badge-icon";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDuration } from "@/lib/duration";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useBadges } from "@/lib/hooks/use-badges";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks } from "@/lib/hooks/use-workspace-data";
import { fetchMembers } from "@/lib/queries/members";
import { fetchStandupHistory } from "@/lib/queries/standups";
import { fetchTimeLogs } from "@/lib/queries/time";
import { localDate } from "@/lib/reports";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { weekRange } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";

export function MemberProfile({ userId }: { userId: string }) {
  const { workspace } = useIdentity();
  const today = useToday();
  const week = weekRange(today, workspace.week_starts_on);
  const { tasks, isLoading: tasksLoading } = useTasks();
  const { statusById } = useLookups();
  const { openTask } = useOpenTask();
  const { badges, byUser } = useBadges();

  const membersQuery = useQuery({
    queryKey: queryKeys.members(workspace.id),
    queryFn: () => fetchMembers(getBrowserSupabase(), workspace.id),
  });
  const member = membersQuery.data?.find((m) => m.id === userId);

  const standupsQuery = useQuery({
    queryKey: queryKeys.standupHistory(workspace.id, userId),
    queryFn: () => fetchStandupHistory(getBrowserSupabase(), workspace.id, userId),
    enabled: Boolean(member),
  });
  const logsQuery = useQuery({
    queryKey: queryKeys.timeLogsUser(workspace.id, userId, week.start, week.end),
    queryFn: () => fetchTimeLogs(getBrowserSupabase(), workspace.id, { userId, start: week.start, end: week.end }),
    enabled: Boolean(member),
  });

  if (membersQuery.isPending || tasksLoading) return <Skeleton className="mx-auto h-96 max-w-3xl rounded-2xl" />;
  if (!member) notFound();

  const assigned = tasks.filter((t) => t.assigneeId === userId);
  const open = assigned.filter((t) => statusById.get(t.statusId)?.category !== "done");
  const recentDone = assigned
    .filter((t) => t.completedAt)
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""))
    .slice(0, 8);
  const earned = byUser.get(userId) ?? [];
  const weekMinutes = (logsQuery.data ?? []).reduce((sum, l) => sum + l.minutes, 0);
  const minutesByDay = new Map<string, number>();
  for (const log of logsQuery.data ?? []) minutesByDay.set(log.date, (minutesByDay.get(log.date) ?? 0) + log.minutes);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Button nativeButton={false} variant="ghost" size="sm" render={<Link href="/team" />}>
        <ArrowLeft /> Team
      </Button>

      <header className="flex flex-wrap items-start gap-4 rounded-2xl bg-card p-5 shadow-xs">
        <PersonAvatar person={{ id: member.id, full_name: member.fullName, avatar_url: member.avatarUrl }} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">{member.fullName}</h1>
            {!member.isActive ? (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">Deactivated</span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">{member.roleTitle ?? "No role yet"}</p>
          {member.emojiStatus ? <p className="mt-1 text-sm">{member.emojiStatus}</p> : null}
          {member.bio ? <p className="mt-2 text-sm text-muted-foreground">{member.bio}</p> : null}
          <p className="mt-2 text-xs text-muted-foreground">
            Member since {format(parseISO(member.createdAt || member.joinedAt), "d MMM yyyy")}
          </p>
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <span className="inline-flex items-center gap-1 font-bold">
              <Flame className="size-3.5 text-amber-500" aria-hidden /> {member.currentStreak}-day streak
              <span className="font-normal text-muted-foreground">(best {member.longestStreak})</span>
            </span>
            <span className="font-bold tabular-nums">{member.xp} XP</span>
            <span className="text-muted-foreground">{formatDuration(weekMinutes)} this week</span>
          </div>
        </div>
      </header>

      <section className="rounded-2xl bg-card p-4 shadow-xs">
        <h2 className="mb-3 font-extrabold">Badges</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {badges.map((badge) => {
            const earnedAt = earned.find((e) => e.badgeId === badge.id)?.earnedAt;
            return (
              <div
                key={badge.id}
                className={cn("flex items-start gap-2.5 rounded-xl border border-border p-2.5", !earnedAt && "opacity-50")}
              >
                <BadgeIcon code={badge.code} locked={!earnedAt} />
                <div className="min-w-0">
                  <p className="text-sm font-bold">{badge.name}</p>
                  <p className="text-xs text-muted-foreground">{badge.description}</p>
                  {earnedAt ? (
                    <p className="mt-0.5 text-xs font-semibold text-primary">
                      Earned {format(parseISO(localDate(earnedAt, workspace.timezone)), "d MMM yyyy")}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-card p-4 shadow-xs">
        <h2 className="mb-3 font-extrabold">Open tasks ({open.length})</h2>
        {open.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inbox zero.</p>
        ) : (
          <ul className="space-y-1.5">
            {open.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                  onClick={() => openTask(task.key)}
                >
                  <span className="font-bold tabular-nums text-muted-foreground">{task.key}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{task.title}</span>
                  <span className="text-xs text-muted-foreground">{statusById.get(task.statusId)?.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-card p-4 shadow-xs">
        <h2 className="mb-3 font-extrabold">Recently shipped</h2>
        {recentDone.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing completed yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {recentDone.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                  onClick={() => openTask(task.key)}
                >
                  <span className="font-bold tabular-nums text-muted-foreground">{task.key}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{task.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {task.completedAt ? format(parseISO(localDate(task.completedAt, workspace.timezone)), "d MMM") : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <h2 className="mb-3 font-extrabold">Standup history</h2>
          {standupsQuery.isPending ? (
            <Skeleton className="h-32 rounded-xl" />
          ) : (standupsQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No standups yet.</p>
          ) : (
            <ul className="space-y-2">
              {(standupsQuery.data ?? []).slice(0, 7).map((s) => (
                <li key={s.id} className="rounded-xl border border-border px-2.5 py-2 text-sm">
                  <p className="text-xs font-bold text-muted-foreground">{format(parseISO(s.date), "EEE d MMM")}</p>
                  <p className="mt-1 line-clamp-2">{s.today || s.yesterday || "—"}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <h2 className="mb-3 font-extrabold">This week&apos;s hours</h2>
          {logsQuery.isPending ? (
            <Skeleton className="h-32 rounded-xl" />
          ) : weekMinutes === 0 ? (
            <p className="text-sm text-muted-foreground">No hours logged this week.</p>
          ) : (
            <ul className="space-y-1.5">
              {[...minutesByDay.entries()]
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([date, minutes]) => (
                  <li key={date} className="flex items-center justify-between text-sm">
                    <span>{format(parseISO(date), "EEE d MMM")}</span>
                    <span className="font-bold tabular-nums">{formatDuration(minutes)}</span>
                  </li>
                ))}
              <li className="flex items-center justify-between border-t border-border pt-2 text-sm font-extrabold">
                <span>Total</span>
                <span className="tabular-nums">{formatDuration(weekMinutes)}</span>
              </li>
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
