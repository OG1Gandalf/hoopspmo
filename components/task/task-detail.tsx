"use client";

import { Check, ExternalLink, Link2, Search, Trash2 } from "lucide-react";
import { TypeIcon } from "@/components/glyphs";
import { TASK_TYPES } from "@/lib/domain";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PresenceAvatars } from "@/components/board/presence-avatars";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { statusesForBoard } from "@/lib/board/columns";
import { sortByBoardRank } from "@/lib/board/ranks";
import { usePresence } from "@/lib/hooks/use-presence";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useTaskDetail } from "@/lib/hooks/use-task-detail";
import { useTasks, useWorkspaceMeta, useLookups } from "@/lib/hooks/use-workspace-data";
import type { Json } from "@/lib/supabase/database.types";
import type { TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ActivityFeed } from "./activity-feed";
import { TaskAttachments } from "./task-attachments";
import { TaskComments } from "./task-comments";
import { TaskDescription } from "./task-description";
import { TaskProperties } from "./task-properties";
import { TaskSubtasks } from "./task-subtasks";
import { TaskTime } from "./task-time";

type Props = {
  taskKey: string;
  layout: "drawer" | "page";
  /** Called after the task is deleted (to close the drawer / leave the page). */
  onGone: () => void;
};

export function TaskDetail({ taskKey, layout, onGone }: Props) {
  const key = taskKey.toUpperCase();
  const { tasks } = useTasks();
  const detail = useTaskDetail(key);
  const cached = tasks.find((t) => t.key === key);
  const task = cached ?? detail.data ?? null;

  if (!task) {
    if (detail.isPending) return <DetailSkeleton />;
    return (
      <div className="grid place-items-center gap-3 py-16 text-center">
        <div aria-hidden className="grid size-20 place-items-center rounded-3xl bg-card text-primary shadow-xs ring-1 ring-border">
          <Search className="size-8" />
        </div>
        <h2 className="text-lg font-extrabold">Can&apos;t find {key}</h2>
        <p className="text-sm text-muted-foreground">It may have been deleted, or the link has a typo.</p>
        <Button variant="outline" onClick={onGone}>Back to the board</Button>
      </div>
    );
  }

  return (
    <TaskDetailBody
      task={task}
      description={detail.data?.description ?? null}
      descriptionLoading={detail.isPending}
      layout={layout}
      onGone={onGone}
    />
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading task">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function TaskDetailBody({
  task, description, descriptionLoading, layout, onGone,
}: { task: TaskCard; description: Json | null; descriptionLoading: boolean; layout: "drawer" | "page"; onGone: () => void }) {
  const { me } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const { statusById } = useLookups();
  const { tasks } = useTasks();
  const { moveTask, deleteTask, updateTask } = useTaskActions();
  const { viewers, setTyping } = usePresence(`task:${task.id}`);
  const isDone = statusById.get(task.statusId)?.category === "done";

  const markDone = () => {
    const doneStatus = statusesForBoard(meta, task.projectId).find((s) => s.category === "done");
    if (!doneStatus) {
      toast("This project has no “done” column yet");
      return;
    }
    const column = sortByBoardRank(tasks.filter((t) => t.statusId === doneStatus.id && t.projectId === task.projectId));
    void moveTask({ task, toStatusId: doneStatus.id, columnTasks: column, toIndex: column.length });
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/task/${task.key}`);
    toast.success("Link copied");
  };

  const typingNames = viewers.filter((v) => v.typing).map((v) => v.name.split(" ")[0]);

  const properties = <TaskProperties task={task} columns={layout === "drawer" ? 2 : 1} />;
  const main = (
    <div className="space-y-6">
      {descriptionLoading ? <Skeleton className="h-40 w-full" /> : <TaskDescription key={task.id} task={task} description={description} />}
      <TaskSubtasks task={task} />
      <TaskAttachments task={task} />
      <Tabs defaultValue="comments">
        <TabsList>
          <TabsTrigger value="comments">Comments</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="time">Time</TabsTrigger>
        </TabsList>
        <TabsContent value="comments" className="pt-3">
          <TaskComments task={task} typingNames={typingNames} onTyping={setTyping} />
        </TabsContent>
        <TabsContent value="activity" className="pt-3">
          <ActivityFeed taskId={task.id} />
        </TabsContent>
        <TabsContent value="time" className="pt-3">
          <TaskTime task={task} />
        </TabsContent>
      </Tabs>
    </div>
  );

  return (
    <div className="space-y-5">
      <header className="space-y-3">
        <div className={cn("flex flex-wrap items-center gap-2", layout === "drawer" && "pr-10")}>
          <span aria-hidden title={TASK_TYPES[task.type].label}><TypeIcon type={task.type} className="size-5 text-muted-foreground" /></span>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm font-extrabold tabular-nums">{task.key}</span>
          <PresenceAvatars viewers={viewers} />
          <div className="ml-auto flex items-center gap-1">
            <Button
              size="sm"
              variant={isDone ? "secondary" : "default"}
              disabled={isDone}
              onClick={markDone}
              className={cn("rounded-full font-bold")}
            >
              <Check aria-hidden /> {isDone ? "Done" : "Mark done"}
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Copy link" title="Copy link" onClick={() => void copyLink()}>
              <Link2 aria-hidden />
            </Button>
            {layout === "drawer" ? (
              <Button size="icon-sm" variant="ghost" aria-label="Open full page" title="Open full page" nativeButton={false} render={<Link href={`/task/${task.key}`} />}>
                <ExternalLink aria-hidden />
              </Button>
            ) : null}
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="Delete task"
              title="Delete task"
              onClick={() => {
                void deleteTask(task);
                onGone();
              }}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        </div>
        <TitleField task={task} onSave={(title) => void updateTask(task, { title })} />
        {!me ? (
          <p className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground">
            Pick who you are (top right) so your changes are credited to you.
          </p>
        ) : null}
      </header>

      {layout === "page" ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {main}
          <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start" aria-label="Task properties">
            <h2 className="text-sm font-extrabold">Properties</h2>
            {properties}
          </aside>
        </div>
      ) : (
        <>
          <section aria-label="Task properties">{properties}</section>
          {main}
        </>
      )}
    </div>
  );
}

function TitleField({ task, onSave }: { task: TaskCard; onSave: (title: string) => void }) {
  const [text, setText] = useState(task.title);
  const [seen, setSeen] = useState(task.title);
  if (seen !== task.title) {
    setSeen(task.title);
    setText(task.title);
  }

  const commit = () => {
    const clean = text.trim();
    if (!clean) setText(task.title);
    else if (clean !== task.title) onSave(clean);
  };

  return (
    <input
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setText(task.title);
      }}
      maxLength={200}
      aria-label="Task title"
      className="w-full rounded-lg bg-transparent px-1 py-0.5 text-2xl font-extrabold leading-tight tracking-tight outline-none hover:bg-muted/50 focus:bg-card focus:ring-3 focus:ring-ring/40"
    />
  );
}
