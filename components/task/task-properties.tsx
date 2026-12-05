"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Eye, Plus, Tag, Ban } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { statusesForBoard } from "@/lib/board/columns";
import { sortByBoardRank } from "@/lib/board/ranks";
import { PLATFORMS, PRIORITIES, TASK_TYPES } from "@/lib/domain";
import { formatDuration, parseDuration } from "@/lib/duration";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useRefreshTask, useTaskExtras } from "@/lib/hooks/use-task-detail";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useLookups, useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { createLabel, setBlocker, setTaskLabel, setWatcher } from "@/lib/queries/task-details";
import { enabledTaskTypes } from "@/lib/settings";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { PLATFORM_KEYS, PRIORITY_KEYS, type Platform, type TaskCard, type TaskPriority, type TaskType } from "@/lib/types";

const LABEL_COLORS = ["#7C3AED", "#EC4899", "#38BDF8", "#F59E0B", "#22C55E", "#EF4444"];

function Row({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn("grid content-start gap-1", wide && "sm:col-span-2")}>
      <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function TaskProperties({ task, columns = 1 }: { task: TaskCard; columns?: 1 | 2 }) {
  const { team, me, workspace } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const { projectById, clientById } = useLookups();
  const { tasks } = useTasks();
  const { updateTask, moveTask } = useTaskActions();

  const project = projectById.get(task.projectId);
  const client = project?.clientId ? clientById.get(project.clientId) : undefined;
  const statuses = statusesForBoard(meta, task.projectId);
  const storyPointsOn = workspace.settings.story_points_enabled === true;

  const personOptions = team.map((m) => ({
    value: m.id,
    label: (
      <span className="flex items-center gap-2">
        <PersonAvatar person={m} size="sm" /> {m.full_name}
      </span>
    ),
  }));

  const siblings = tasks.filter((t) => t.projectId === task.projectId && t.id !== task.id && t.parentTaskId !== task.id);

  return (
    <dl className={cn("grid gap-x-4 gap-y-3", columns === 2 && "sm:grid-cols-2")}>
      <Row label="Status">
        <OptionSelect
          aria-label="Status"
          value={task.statusId}
          onValueChange={(statusId) => {
            if (!statusId || statusId === task.statusId) return;
            const column = sortByBoardRank(tasks.filter((t) => t.statusId === statusId && t.projectId === task.projectId));
            void moveTask({ task, toStatusId: statusId, columnTasks: column, toIndex: column.length });
          }}
          options={statuses.map((s) => ({ value: s.id, label: s.name }))}
        />
      </Row>
      <Row label="Assignee">
        <OptionSelect
          aria-label="Assignee"
          value={task.assigneeId}
          onValueChange={(assigneeId) => void updateTask(task, { assigneeId })}
          noneLabel="Unassigned"
          options={personOptions}
        />
      </Row>
      <Row label="Reporter">
        <OptionSelect
          aria-label="Reporter"
          value={task.reporterId}
          onValueChange={(reporterId) => void updateTask(task, { reporterId })}
          noneLabel="Nobody"
          options={personOptions}
        />
      </Row>
      <Row label="Type">
        <OptionSelect
          aria-label="Type"
          value={task.type}
          onValueChange={(type) => type && void updateTask(task, { type: type as TaskType })}
          options={enabledTaskTypes(workspace.settings, task.type).map((t) => ({ value: t, label: TASK_TYPES[t].label }))}
        />
      </Row>
      <Row label="Priority">
        <OptionSelect
          aria-label="Priority"
          value={task.priority}
          onValueChange={(priority) => priority && void updateTask(task, { priority: priority as TaskPriority })}
          options={PRIORITY_KEYS.map((p) => ({ value: p, label: PRIORITIES[p].label }))}
        />
      </Row>
      <Row label="Project" wide>
        <p className="flex items-center gap-2 text-sm font-semibold">
          {project?.name}
          {client ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              · <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: client.brandColor }} /> {client.name}
            </span>
          ) : null}
        </p>
      </Row>
      <Row label="Cycle">
        <OptionSelect
          aria-label="Cycle"
          value={task.cycleId}
          onValueChange={(cycleId) => void updateTask(task, { cycleId })}
          noneLabel="Backlog (no cycle)"
          options={meta.cycles
            .filter((c) => c.status !== "completed" || c.id === task.cycleId)
            .map((c) => ({ value: c.id, label: c.name }))}
        />
      </Row>
      <Row label="Due date">
        <Input
          type="date"
          aria-label="Due date"
          value={task.dueDate ?? ""}
          onChange={(e) => void updateTask(task, { dueDate: e.target.value || null })}
        />
      </Row>
      <Row label="Publish date">
        <Input
          type="date"
          aria-label="Publish date"
          value={task.publishDate ?? ""}
          onChange={(e) => void updateTask(task, { publishDate: e.target.value || null })}
        />
      </Row>
      <Row label="Platform">
        <OptionSelect
          aria-label="Platform"
          value={task.platform}
          onValueChange={(platform) => void updateTask(task, { platform: platform as Platform | null })}
          noneLabel="—"
          options={PLATFORM_KEYS.map((p) => ({ value: p, label: PLATFORMS[p].label }))}
        />
      </Row>
      <Row label="Estimate">
        <EstimateField task={task} />
      </Row>
      {storyPointsOn ? (
        <Row label="Story points">
          <Input
            type="number"
            min={0}
            max={100}
            aria-label="Story points"
            value={task.storyPoints ?? ""}
            onChange={(e) => void updateTask(task, { storyPoints: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
          />
        </Row>
      ) : null}
      <Row label="Labels" wide>
        <LabelPicker task={task} />
      </Row>
      <Row label="Watchers" wide>
        <WatcherPicker task={task} meId={me?.id ?? null} />
      </Row>
      <Row label="Parent task" wide>
        <OptionSelect
          aria-label="Parent task"
          value={task.parentTaskId}
          onValueChange={(parentTaskId) => void updateTask(task, { parentTaskId })}
          noneLabel="None"
          options={siblings.map((t) => ({ value: t.id, label: `${t.key} ${t.title}` }))}
        />
      </Row>
      <Row label="Blocked by" wide>
        <BlockerPicker task={task} />
      </Row>
    </dl>
  );
}

function EstimateField({ task }: { task: TaskCard }) {
  const { updateTask } = useTaskActions();
  const [text, setText] = useState(formatDuration(task.estimateMinutes));
  const [seen, setSeen] = useState(task.estimateMinutes);
  // Follow changes made elsewhere (undo, teammate) when we're not mid-edit.
  if (seen !== task.estimateMinutes) {
    setSeen(task.estimateMinutes);
    setText(formatDuration(task.estimateMinutes));
  }

  const commit = () => {
    const trimmed = text.trim();
    if (trimmed === "") {
      if (task.estimateMinutes !== null) void updateTask(task, { estimateMinutes: null });
      return;
    }
    const minutes = parseDuration(trimmed);
    if (minutes === null || minutes > 60 * 24 * 30) {
      toast.error("Try something like 1h 30m, 45m or 2h");
      setText(formatDuration(task.estimateMinutes));
      return;
    }
    setText(formatDuration(minutes));
    if (minutes !== task.estimateMinutes) void updateTask(task, { estimateMinutes: minutes });
  };

  return (
    <Input
      aria-label="Estimate"
      placeholder="e.g. 1h 30m"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

function LabelPicker({ task }: { task: TaskCard }) {
  const { meta } = useWorkspaceMeta();
  const { workspace } = useIdentity();
  const queryClient = useQueryClient();
  const refresh = useRefreshTask();
  const [name, setName] = useState("");
  const [color, setColor] = useState(LABEL_COLORS[0]);
  const labels = task.labelIds.flatMap((id) => meta.labels.find((l) => l.id === id) ?? []);

  const toggle = async (labelId: string, on: boolean) => {
    try {
      await setTaskLabel(getBrowserSupabase(), task.id, labelId, on);
      await refresh(task.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update labels");
    }
  };

  const create = async () => {
    const clean = name.trim();
    if (!clean) return;
    try {
      const id = await createLabel(getBrowserSupabase(), workspace.id, clean, color);
      await queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) });
      await toggle(id, true);
      setName("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the label");
    }
  };

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" className="h-auto min-h-8 w-full justify-start gap-1.5 py-1" />}>
        {labels.length === 0 ? (
          <span className="flex items-center gap-1.5 text-muted-foreground"><Tag aria-hidden /> Add labels</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {labels.map((l) => (
              <span key={l.id} className="rounded-full px-2 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: l.color }}>
                {l.name}
              </span>
            ))}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <div className="max-h-48 space-y-0.5 overflow-auto">
          {meta.labels.length === 0 ? <p className="px-1 text-xs text-muted-foreground">No labels yet. Create the first one below.</p> : null}
          {meta.labels.map((l) => (
            <label key={l.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted">
              <Checkbox checked={task.labelIds.includes(l.id)} onCheckedChange={(c) => void toggle(l.id, c === true)} />
              <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: l.color }} />
              <span className="truncate font-medium">{l.name}</span>
            </label>
          ))}
        </div>
        <form
          className="grid gap-2 border-t border-border pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New label name" aria-label="New label name" maxLength={30} />
          <div className="flex items-center gap-1.5">
            {LABEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className="size-5 rounded-full outline-none ring-offset-2 ring-offset-popover focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
                style={{ backgroundColor: c }}
              />
            ))}
            <Button type="submit" size="sm" className="ml-auto" disabled={!name.trim()}>
              <Plus aria-hidden /> Create
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function WatcherPicker({ task, meId }: { task: TaskCard; meId: string | null }) {
  const { team } = useIdentity();
  const queryClient = useQueryClient();
  const { data } = useTaskExtras(task.id);
  const watchers = data?.watcherIds ?? [];

  const toggle = async (userId: string, on: boolean) => {
    try {
      await setWatcher(getBrowserSupabase(), task.id, userId, on);
      await queryClient.invalidateQueries({ queryKey: queryKeys.extras(task.id) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update watchers");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Popover>
        <PopoverTrigger render={<Button variant="outline" className="min-w-0 flex-1 justify-start gap-1.5" />}>
          <Eye aria-hidden />
          {watchers.length === 0 ? (
            <span className="text-muted-foreground">No watchers</span>
          ) : (
            <span className="flex -space-x-1.5">
              {watchers.slice(0, 5).map((id) => {
                const m = team.find((p) => p.id === id);
                return m ? <PersonAvatar key={id} person={m} size="sm" className="ring-2 ring-background" /> : null;
              })}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56">
          {team.map((m) => (
            <label key={m.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted">
              <Checkbox checked={watchers.includes(m.id)} onCheckedChange={(c) => void toggle(m.id, c === true)} />
              <PersonAvatar person={m} size="sm" />
              <span className="truncate font-medium">{m.full_name}</span>
            </label>
          ))}
        </PopoverContent>
      </Popover>
      {meId ? (
        <Button variant="ghost" size="sm" onClick={() => void toggle(meId, !watchers.includes(meId))}>
          {watchers.includes(meId) ? "Unwatch" : "Watch"}
        </Button>
      ) : null}
    </div>
  );
}

function BlockerPicker({ task }: { task: TaskCard }) {
  const queryClient = useQueryClient();
  const { tasks } = useTasks();
  const { data } = useTaskExtras(task.id);
  const [search, setSearch] = useState("");
  const blockers = data?.blockedByIds ?? [];
  const blockerTasks = blockers.flatMap((id) => tasks.find((t) => t.id === id) ?? []);

  const candidates = tasks
    .filter((t) => t.id !== task.id)
    .filter((t) => `${t.key} ${t.title}`.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 40);

  const toggle = async (blockerId: string, on: boolean) => {
    try {
      await setBlocker(getBrowserSupabase(), task.id, blockerId, on);
      await queryClient.invalidateQueries({ queryKey: queryKeys.extras(task.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.activity(task.id) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update blockers");
    }
  };

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" className="h-auto min-h-8 w-full justify-start gap-1.5 py-1" />}>
        <Ban aria-hidden />
        {blockerTasks.length === 0 ? (
          <span className="text-muted-foreground">Not blocked</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {blockerTasks.map((t) => (
              <span key={t.id} className="rounded-full bg-overdue/15 px-2 py-0.5 text-xs font-bold text-overdue">{t.key}</span>
            ))}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a task…" aria-label="Find a blocking task" />
        <div className="max-h-52 space-y-0.5 overflow-auto">
          {candidates.map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted">
              <Checkbox checked={blockers.includes(t.id)} onCheckedChange={(c) => void toggle(t.id, c === true)} />
              <span className="text-xs font-bold text-muted-foreground">{t.key}</span>
              <span className="truncate font-medium">{t.title}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
