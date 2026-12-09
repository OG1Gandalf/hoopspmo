"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Copy, Flame, Mail, Pencil, Plus, Trophy, UserMinus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { BadgeIcon } from "@/components/fun/badge-icon";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useBadges } from "@/lib/hooks/use-badges";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks } from "@/lib/hooks/use-workspace-data";
import { queueInviteEmail } from "@/app/actions/email";
import { switchWorkspace } from "@/app/actions/workspace";
import {
  createInvite,
  createWorkspace,
  fetchInvites,
  fetchMembers,
  renameWorkspace,
  revokeInvite,
  setMemberActive,
  type Member,
} from "@/lib/queries/members";
import { fetchActiveTimers, fetchTimeLogs } from "@/lib/queries/time";
import { localDate } from "@/lib/reports";
import { readPrefs } from "@/lib/settings";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { weekRange } from "@/lib/utils/dates";
import { cn } from "@/lib/utils";

function shellMembersFromTeam(
  team: ReturnType<typeof useIdentity>["team"],
): Member[] {
  return team.map((m) => ({
    id: m.id,
    fullName: m.full_name,
    avatarUrl: m.avatar_url,
    roleTitle: m.role_title,
    emojiStatus: m.emoji_status,
    bio: null,
    xp: m.xp,
    currentStreak: m.current_streak,
    longestStreak: m.current_streak,
    isActive: true,
    joinedAt: "",
    createdAt: "",
    role: m.member_role ?? "member",
  }));
}

export function TeamPage() {
  const { workspace, me, team, isAdmin, myWorkspaces } = useIdentity();
  const today = useToday();
  const week = weekRange(today, workspace.week_starts_on);
  const prefs = readPrefs(workspace.settings);
  const { tasks } = useTasks();
  const { statusById } = useLookups();
  const { openTask } = useOpenTask();
  const { badges, badgeById, byUser } = useBadges();
  const queryClient = useQueryClient();
  const [pendingNav, startTransition] = useTransition();

  const seed = useMemo(() => shellMembersFromTeam(team), [team]);

  const membersQuery = useQuery({
    queryKey: queryKeys.members(workspace.id),
    queryFn: () => fetchMembers(getBrowserSupabase(), workspace.id),
    initialData: seed,
    staleTime: 15_000,
  });
  const timersQuery = useQuery({
    queryKey: queryKeys.activeTimers(workspace.id),
    queryFn: () => fetchActiveTimers(getBrowserSupabase(), workspace.id),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const logsQuery = useQuery({
    queryKey: queryKeys.timeLogs(workspace.id, week.start, week.end),
    queryFn: () => fetchTimeLogs(getBrowserSupabase(), workspace.id, { start: week.start, end: week.end }),
    staleTime: 60_000,
  });
  const invitesQuery = useQuery({
    queryKey: queryKeys.invites(workspace.id),
    queryFn: () => fetchInvites(getBrowserSupabase(), workspace.id),
    enabled: isAdmin,
    staleTime: 30_000,
  });

  const members = membersQuery.data ?? seed;
  const active = members.filter((m) => m.isActive);
  const inactive = members.filter((m) => !m.isActive);
  const timerByUser = new Map((timersQuery.data ?? []).map((t) => [t.userId, t]));
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const minutesByUser = new Map<string, number>();
  for (const log of logsQuery.data ?? []) {
    minutesByUser.set(log.userId, (minutesByUser.get(log.userId) ?? 0) + log.minutes);
  }

  const shippedThisWeek = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) {
      if (!task.completedAt || !task.assigneeId) continue;
      const day = localDate(task.completedAt, workspace.timezone);
      if (day < week.start || day > week.end) continue;
      counts.set(task.assigneeId, (counts.get(task.assigneeId) ?? 0) + 1);
    }
    return counts;
  }, [tasks, week.start, week.end, workspace.timezone]);

  const leaderboard = useMemo(() => {
    return active
      .map((m) => ({
        member: m,
        shipped: shippedThisWeek.get(m.id) ?? 0,
        xp: m.xp,
      }))
      .sort((a, b) => b.shipped - a.shipped || b.xp - a.xp);
  }, [active, shippedThisWeek]);

  const [email, setEmail] = useState("");
  const [inviting, setInviting] = useState(false);
  const [workspaceName, setWorkspaceName] = useState(workspace.name);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [creating, setCreating] = useState(false);

  const signupUrl =
    typeof window !== "undefined" ? `${window.location.origin}/login` : "/login";

  const refreshMembers = () => queryClient.invalidateQueries({ queryKey: queryKeys.members(workspace.id) });
  const refreshInvites = () => queryClient.invalidateQueries({ queryKey: queryKeys.invites(workspace.id) });

  const invite = async () => {
    if (!isAdmin) {
      toast.error("Only workspace owners and admins can invite");
      return;
    }
    const value = email.trim().toLowerCase();
    if (!value || !value.includes("@")) {
      toast("Enter an email address");
      return;
    }
    setInviting(true);
    try {
      const invite = await createInvite(getBrowserSupabase(), workspace.id, value, me?.id ?? null, "member");
      setEmail("");
      await refreshInvites();
      void queueInviteEmail({
        workspaceId: workspace.id,
        toEmail: value,
        token: invite?.token ?? null,
        role: "member",
      });
      toast.success(`Invited ${value}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't send the invite");
    } finally {
      setInviting(false);
    }
  };

  const toggleActive = async (member: Member) => {
    if (!isAdmin) {
      toast.error("Only workspace owners and admins can change membership");
      return;
    }
    if (member.id === me?.id) {
      toast.error("You can’t deactivate yourself");
      return;
    }
    try {
      await setMemberActive(getBrowserSupabase(), workspace.id, member.id, !member.isActive);
      await refreshMembers();
      toast.success(member.isActive ? `${member.fullName} deactivated` : `${member.fullName} reactivated`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update the member");
    }
  };

  const saveWorkspaceName = async () => {
    if (!isAdmin) return;
    setSavingName(true);
    try {
      await renameWorkspace(getBrowserSupabase(), workspace.id, workspaceName);
      toast.success("Workspace renamed");
      startTransition(() => {
        window.location.reload();
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't rename");
    } finally {
      setSavingName(false);
    }
  };

  const createTeam = async () => {
    setCreating(true);
    try {
      // Keep viewing the current team. Creating a workspace must never hide
      // existing clients/projects by auto-switching to the empty new team.
      await createWorkspace(getBrowserSupabase(), newWorkspaceName.trim());
      const pinned = await switchWorkspace(workspace.id);
      if (!pinned.ok) {
        toast.error(pinned.error);
        return;
      }
      setNewWorkspaceName("");
      toast.success("Team created — your current clients and projects are unchanged", {
        description: "Use the team switcher in the top bar or below when you want to open the new team.",
      });
      startTransition(() => {
        window.location.assign("/team");
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the team");
    } finally {
      setCreating(false);
    }
  };

  const openTeam = async (workspaceId: string) => {
    const res = await switchWorkspace(workspaceId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    startTransition(() => {
      window.location.assign("/team");
    });
  };

  const copySignupLink = async () => {
    try {
      await navigator.clipboard.writeText(signupUrl);
      toast.success("Signup link copied");
    } catch {
      toast.error("Couldn't copy — select the link manually");
    }
  };

  if (membersQuery.isPending && seed.length === 0) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Team</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {workspace.name} · {active.length} active · week of {format(parseISO(week.start), "d MMM")}
          </p>
        </div>
      </header>

      <section className="rounded-2xl bg-card p-4 shadow-xs">
        <h2 className="mb-1 font-extrabold">Workspace</h2>
        <p className="mb-3 text-xs text-muted-foreground">
          {isAdmin
            ? "Name this workspace, or create a new team you own. Creating a team never deletes clients or projects on your other teams."
            : "Need a separate crew? Create a new team — you’ll be the owner. Your current team’s clients and projects stay put."}
        </p>
        {myWorkspaces.length > 1 ? (
          <ul className="mb-4 space-y-1.5">
            {myWorkspaces.map((ws) => {
              const current = ws.id === workspace.id;
              return (
                <li
                  key={ws.id}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                    current ? "border-foreground/20 bg-muted/40" : "border-border",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{ws.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{ws.role}{current ? " · viewing now" : ""}</p>
                  </div>
                  {current ? null : (
                    <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void openTeam(ws.id)}>
                      Switch
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
        {isAdmin ? (
          <form
            className="mb-4 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void saveWorkspaceName();
            }}
          >
            <Input
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              aria-label="Workspace name"
              className="max-w-sm"
            />
            <Button type="submit" variant="outline" className="rounded-xl" disabled={savingName || pendingNav}>
              <Pencil /> Save name
            </Button>
          </form>
        ) : null}
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void createTeam();
          }}
        >
          <Input
            value={newWorkspaceName}
            onChange={(e) => setNewWorkspaceName(e.target.value)}
            placeholder="New team name"
            aria-label="New team name"
            className="max-w-sm"
          />
          <Button type="submit" className="rounded-xl" disabled={creating || pendingNav}>
            <Plus /> Create team
          </Button>
        </form>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {active.map((member) => {
          const timer = timerByUser.get(member.id);
          const current = timer ? taskById.get(timer.taskId) : undefined;
          const open = tasks.filter((t) => t.assigneeId === member.id && statusById.get(t.statusId)?.category !== "done").length;
          const hours = (minutesByUser.get(member.id) ?? 0) / 60;
          const earned = byUser.get(member.id) ?? [];
          return (
            <article key={member.id} className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-xs">
              <div className="flex items-start gap-3">
                <Link href={`/team/${member.id}`} className="shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full">
                  <PersonAvatar person={{ id: member.id, full_name: member.fullName, avatar_url: member.avatarUrl }} size="lg" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/team/${member.id}`} className="truncate text-base font-extrabold hover:underline">
                        {member.fullName}
                      </Link>
                      <p className="truncate text-sm text-muted-foreground">
                        {member.roleTitle ?? "No role yet"}
                        {member.role !== "member" ? (
                          <span className="ml-1 text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                            · {member.role}
                          </span>
                        ) : null}
                      </p>
                      {member.emojiStatus ? <p className="truncate text-xs text-muted-foreground">{member.emojiStatus}</p> : null}
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <Flame className="size-3" aria-hidden /> {member.currentStreak}
                    </span>
                  </div>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-muted/50 px-2.5 py-1.5">
                  <dt className="text-xs text-muted-foreground">Open tasks</dt>
                  <dd className="font-extrabold tabular-nums">{open}</dd>
                </div>
                <div className="rounded-xl bg-muted/50 px-2.5 py-1.5">
                  <dt className="text-xs text-muted-foreground">This week</dt>
                  <dd className="font-extrabold tabular-nums">{hours === 0 ? "0h" : `${Math.floor(hours)}h ${Math.round((hours % 1) * 60)}m`.replace(" 0m", "")}</dd>
                </div>
              </dl>

              <div className="min-h-10">
                {current ? (
                  <button
                    type="button"
                    className="w-full rounded-xl border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => openTask(current.key)}
                  >
                    <span className="font-bold text-primary">Working on</span>
                    <span className="mt-0.5 block truncate font-semibold">
                      {current.key} {current.title}
                    </span>
                  </button>
                ) : (
                  <p className="rounded-xl border border-dashed border-border px-2.5 py-2 text-xs text-muted-foreground">No timer running</p>
                )}
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-1.5">
                {earned.slice(0, 5).map((e) => {
                  const badge = badgeById.get(e.badgeId);
                  if (!badge) return null;
                  return (
                    <span key={e.badgeId} title={`${badge.name}: ${badge.description}`}>
                      <BadgeIcon code={badge.code} className="size-7" />
                    </span>
                  );
                })}
                {earned.length === 0 ? <span className="text-xs text-muted-foreground">No badges yet</span> : null}
                {earned.length > 5 ? <span className="text-xs font-bold text-muted-foreground">+{earned.length - 5}</span> : null}
                <span className="ml-auto text-xs font-bold tabular-nums text-muted-foreground">{member.xp} XP</span>
              </div>

              {isAdmin && member.id !== me?.id ? (
                <Button variant="ghost" size="sm" className="justify-start rounded-xl text-muted-foreground" onClick={() => void toggleActive(member)}>
                  <UserMinus /> Deactivate
                </Button>
              ) : null}
            </article>
          );
        })}
      </div>

      {prefs.leaderboardEnabled ? (
        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Trophy className="size-4 text-amber-500" aria-hidden />
            <h2 className="font-extrabold">Weekly leaderboard</h2>
            <span className="text-xs text-muted-foreground">Tasks shipped this week, then total XP</span>
          </div>
          <ol className="space-y-2">
            {leaderboard.map((row, i) => (
              <li key={row.member.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-muted/50">
                <span className={cn("w-6 text-center text-sm font-extrabold tabular-nums", i === 0 && "text-amber-600")}>{i + 1}</span>
                <PersonAvatar person={{ id: row.member.id, full_name: row.member.fullName, avatar_url: row.member.avatarUrl }} size="sm" />
                <Link href={`/team/${row.member.id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">
                  {row.member.fullName}
                </Link>
                <span className="text-sm tabular-nums text-muted-foreground">{row.shipped} shipped</span>
                <span className="w-16 text-right text-sm font-bold tabular-nums">{row.xp} XP</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="rounded-2xl bg-card p-4 shadow-xs">
        <h2 className="mb-1 font-extrabold">Invite someone</h2>
        {isAdmin ? (
          <>
            <p className="mb-3 text-xs text-muted-foreground">
              Invite with the email they&apos;ll use to sign in. We email a 7-day join link (and queue it if sending is
              temporarily off).
            </p>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void invite();
              }}
            >
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@agency.com"
                aria-label="Invite email"
                className="max-w-sm"
              />
              <Button type="submit" className="rounded-xl" disabled={inviting}>
                <Mail /> Invite
              </Button>
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => void copySignupLink()}>
                <Copy /> Copy signup link
              </Button>
            </form>
            {(invitesQuery.data ?? []).length > 0 ? (
              <ul className="mt-4 space-y-1.5">
                {(invitesQuery.data ?? []).map((inviteRow) => (
                  <li key={inviteRow.id} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                    <Mail className="size-3.5 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-medium">{inviteRow.email}</span>
                    <span className="text-xs text-muted-foreground">{format(parseISO(inviteRow.createdAt), "d MMM")}</span>
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() =>
                        void revokeInvite(getBrowserSupabase(), inviteRow.id)
                          .then(refreshInvites)
                          .then(() => toast.success("Invite revoked"))
                          .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't revoke"))
                      }
                    >
                      Revoke
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Ask a workspace owner or admin to invite teammates.</p>
        )}
      </section>

      {isAdmin && inactive.length > 0 ? (
        <section className="rounded-2xl bg-card p-4 shadow-xs">
          <h2 className="mb-3 font-extrabold">Deactivated</h2>
          <ul className="space-y-2">
            {inactive.map((member) => (
              <li key={member.id} className="flex items-center gap-3">
                <PersonAvatar person={{ id: member.id, full_name: member.fullName, avatar_url: member.avatarUrl }} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{member.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">History kept · {member.xp} XP</p>
                </div>
                <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void toggleActive(member)}>
                  <UserPlus /> Reactivate
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {badges.length === 0 ? null : (
        <p className="text-xs text-muted-foreground">{badges.length} badges available · awarded automatically</p>
      )}
    </div>
  );
}
