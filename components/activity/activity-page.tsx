"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Download, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useDescribeActivity } from "@/components/task/activity-feed";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTION_OPTIONS, describeWorkspaceEntry, haystack, taskSubject, type ActionFilter } from "@/lib/activity";
import { downloadCsv } from "@/lib/csv";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useToday } from "@/lib/hooks/use-today";
import { useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import {
  ACTIVITY_PAGE,
  fetchNameIndex,
  fetchWorkspaceActivity,
  type ActivityQuery,
  type WorkspaceActivity,
} from "@/lib/queries/activity";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { localDate } from "@/lib/reports";
import { cn } from "@/lib/utils";

export function ActivityPage() {
  const { workspace, team } = useIdentity();
  const today = useToday();
  const { meta } = useWorkspaceMeta();
  const describeTask = useDescribeActivity();
  const { openTask } = useOpenTask();

  const [actorId, setActorId] = useState<string | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [action, setAction] = useState<ActionFilter | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");

  const namesQuery = useQuery({
    queryKey: queryKeys.nameIndex(workspace.id),
    queryFn: () => fetchNameIndex(getBrowserSupabase(), workspace.id),
    staleTime: 60_000,
  });
  const names = namesQuery.data;

  const scope = useMemo(() => {
    if (!names || (!clientId && !projectId)) return null;
    const projectIds = [...names.projects.entries()]
      .filter(([id, p]) => (projectId ? id === projectId : p.clientId === clientId))
      .map(([id]) => id);
    const projectSet = new Set(projectIds);
    const taskIds = [...names.tasks.entries()].filter(([, t]) => projectSet.has(t.projectId)).map(([id]) => id);
    return { taskIds, entityIds: [...projectIds, ...(clientId ? [clientId] : [])] };
  }, [names, clientId, projectId]);

  const query: ActivityQuery = {
    actorId,
    actions: action ? [action] : null,
    from: from ? `${from}T00:00:00.000Z` : null,
    to: to ? `${to}T23:59:59.999Z` : null,
    scope,
  };
  const filterKey = JSON.stringify(query);

  const feed = useInfiniteQuery({
    queryKey: queryKeys.activityFeed(workspace.id, filterKey),
    queryFn: ({ pageParam }) =>
      fetchWorkspaceActivity(getBrowserSupabase(), workspace.id, query, pageParam ?? null),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.length < ACTIVITY_PAGE ? undefined : last[last.length - 1]?.createdAt ?? undefined),
  });

  const entries = useMemo(() => feed.data?.pages.flat() ?? [], [feed.data]);
  const personById = useMemo(() => new Map(team.map((m) => [m.id, m])), [team]);

  type Line = { entry: WorkspaceActivity; text: string; taskKey: string | null; key: string };
  const lines: Line[] = useMemo(() => {
    if (!names) return [];
    const nameOf = (id: string | null) => (id ? (personById.get(id)?.full_name ?? "Someone") : "Someone");
    const out: Line[] = [];
    for (const entry of entries) {
      const task = entry.taskId ? names.tasks.get(entry.taskId) : undefined;
      const subject = taskSubject(task);
      const taskLines =
        entry.entityType === "task" || entry.entityType === "comment"
          ? describeTask(entry, subject)
          : describeWorkspaceEntry(entry, names);
      for (let i = 0; i < taskLines.length; i++) {
        out.push({ entry, text: taskLines[i], taskKey: task?.key ?? null, key: `${entry.id}-${i}` });
      }
    }
    const q = search.trim().toLowerCase();
    if (!q) return out;
    return out.filter((l) => haystack(nameOf(l.entry.actorId), [l.text], l.taskKey ?? undefined).includes(q));
  }, [entries, names, describeTask, search, personById]);

  const days = useMemo(() => {
    const groups = new Map<string, Line[]>();
    for (const line of lines) {
      const day = localDate(line.entry.createdAt, workspace.timezone);
      const list = groups.get(day) ?? [];
      list.push(line);
      groups.set(day, list);
    }
    return [...groups.entries()];
  }, [lines, workspace.timezone]);

  const projectsForClient = meta.projects.filter((p) => !clientId || p.clientId === clientId);

  const exportCsv = () => {
    downloadCsv(
      `activity-${today}`,
      ["When", "Who", "Action", "What", "Task"],
      lines.map((l) => [
        l.entry.createdAt,
        l.entry.actorId ? (personById.get(l.entry.actorId)?.full_name ?? "Someone") : "Someone",
        l.entry.action,
        l.text,
        l.taskKey ?? "",
      ]),
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Activity</h1>
          <p className="mt-1 text-sm text-muted-foreground">Everything the team did, newest first. Append-only.</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-xl" onClick={exportCsv} disabled={lines.length === 0}>
          <Download /> CSV
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3 shadow-xs">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            aria-label="Search activity"
            className="h-8 pl-8"
          />
        </div>
        <OptionSelect
          size="sm"
          className="w-36"
          aria-label="Person"
          value={actorId}
          onValueChange={setActorId}
          noneLabel="Everyone"
          options={team.map((m) => ({ value: m.id, label: m.full_name }))}
        />
        <OptionSelect
          size="sm"
          className="w-40"
          aria-label="Client"
          value={clientId}
          onValueChange={(v) => {
            setClientId(v);
            setProjectId(null);
          }}
          noneLabel="All clients"
          options={meta.clients.map((c) => ({ value: c.id, label: c.name }))}
        />
        <OptionSelect
          size="sm"
          className="w-44"
          aria-label="Project"
          value={projectId}
          onValueChange={setProjectId}
          noneLabel="All projects"
          options={projectsForClient.map((p) => ({ value: p.id, label: `${p.key} · ${p.name}` }))}
        />
        <OptionSelect
          size="sm"
          className="w-40"
          aria-label="Action"
          value={action}
          onValueChange={(v) => setAction(v as ActionFilter | null)}
          noneLabel="All actions"
          options={ACTION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
        />
        <Input type="date" aria-label="From" className="h-8 w-38" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" aria-label="To" className="h-8 w-38" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
      </div>

      {feed.isPending || namesQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-2xl" />
          ))}
        </div>
      ) : days.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center text-sm text-muted-foreground">
          Nothing matches these filters.
        </p>
      ) : (
        <div className="space-y-6">
          {days.map(([day, dayLines]) => (
            <section key={day}>
              <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                {day === today ? "Today" : format(parseISO(day), "EEEE d MMMM yyyy")}
              </h2>
              <ol className="space-y-2">
                {dayLines.map(({ entry, text, taskKey, key }) => {
                  const actor = entry.actorId ? personById.get(entry.actorId) : undefined;
                  return (
                    <li key={key} className="flex items-start gap-3 rounded-2xl bg-card px-3 py-2.5 shadow-xs">
                      {actor ? (
                        <PersonAvatar person={actor} size="sm" />
                      ) : (
                        <span aria-hidden className="size-6 shrink-0 rounded-full bg-muted" />
                      )}
                      <div className="min-w-0 flex-1 text-sm">
                        <p>
                          <span className="font-bold">{actor?.full_name ?? "Someone"}</span>{" "}
                          {taskKey ? (
                            <>
                              {text.split(taskKey)[0]}
                              <button
                                type="button"
                                className="font-bold text-primary hover:underline"
                                onClick={() => openTask(taskKey)}
                              >
                                {taskKey}
                              </button>
                              {text.slice(text.indexOf(taskKey) + taskKey.length)}
                            </>
                          ) : (
                            text
                          )}
                        </p>
                        <time
                          dateTime={entry.createdAt}
                          className="text-xs text-muted-foreground"
                          title={new Date(entry.createdAt).toLocaleString()}
                        >
                          {format(parseISO(entry.createdAt), "h:mm a")}
                        </time>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {feed.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                variant="outline"
                className="rounded-xl"
                disabled={feed.isFetchingNextPage}
                onClick={() => void feed.fetchNextPage()}
              >
                {feed.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : (
            <p className={cn("text-center text-xs text-muted-foreground", lines.length < 8 && "hidden")}>End of the log.</p>
          )}
        </div>
      )}
    </div>
  );
}
