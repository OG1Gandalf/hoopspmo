"use client";

import { Compass, FolderKanban, LoaderCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { useNewTask } from "@/components/task/new-task-provider";
import { Button } from "@/components/ui/button";
import { applyFilters } from "@/lib/board/filters";
import { statusesForBoard } from "@/lib/board/columns";
import { buildLanes } from "@/lib/board/lanes";
import { useBoardFilters } from "@/lib/hooks/use-board-filters";
import { usePresence } from "@/lib/hooks/use-presence";
import { useLookups, useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { BoardSkeleton } from "./board-skeleton";
import { BoardView } from "./board-view";
import { CycleSelect, NewTaskButton, ProjectSwitcher } from "./board-header";
import { FiltersBar } from "./filters-bar";
import { PresenceAvatars } from "./presence-avatars";

/** The Kanban board for one project, or for every project when `projectId` is null. */
export function BoardPage({ projectId }: { projectId: string | null }) {
  const { me, team } = useIdentity();
  const { meta, isLoading: metaLoading, error: metaError } = useWorkspaceMeta();
  const { tasks, isLoading: tasksLoading, error: tasksError } = useTasks();
  const { projectById } = useLookups();
  const { filters, setFilters } = useBoardFilters();
  const { openNewTask } = useNewTask();
  const { viewers } = usePresence(`board:${projectId ?? "all"}`);

  const project = projectId ? (projectById.get(projectId) ?? null) : null;
  const statuses = useMemo(() => statusesForBoard(meta, projectId), [meta, projectId]);

  const lanes = useMemo(() => {
    const clientIdOfProject = (id: string) => projectById.get(id)?.clientId ?? null;
    const scoped = projectId ? tasks.filter((t) => t.projectId === projectId) : tasks;
    const filtered = applyFilters(scoped, filters, {
      meId: me?.id ?? null,
      activeCycleId: meta.cycles.find((c) => c.status === "active")?.id ?? null,
      clientIdOfProject,
    });
    return buildLanes(filtered, filters.group, { team, clients: meta.clients, clientIdOfProject });
  }, [tasks, projectId, filters, me?.id, meta.cycles, meta.clients, projectById, team]);

  const loading = metaLoading || tasksLoading;
  const error = metaError ?? tasksError;
  const totalShown = lanes.reduce((n, l) => n + l.tasks.length, 0);
  const projectMissing = !loading && projectId !== null && project === null;

  return (
    <div className="flex h-[calc(100dvh-13rem)] flex-col gap-3 md:h-[calc(100dvh-7.5rem)]">
      <div className="flex flex-col gap-3 rounded-2xl bg-card p-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <ProjectSwitcher current={project} projects={meta.projects.filter((p) => p.status !== "completed")} />
        <CycleSelect value={filters.cycle} onChange={(cycle) => setFilters({ cycle })} cycles={meta.cycles} />
        <div className="ml-auto flex items-center gap-3">
          <PresenceAvatars viewers={viewers} />
          <NewTaskButton onClick={() => openNewTask({ projectId: projectId ?? undefined })} />
        </div>
      </div>
      <FiltersBar filters={filters} onChange={setFilters} />
      </div>

      {error ? (
        <EmptyState icon={LoaderCircle} title="Couldn't load the board" body={error instanceof Error ? error.message : "Something went wrong."}>
          <Button onClick={() => window.location.reload()}>Try again</Button>
        </EmptyState>
      ) : loading ? (
        <BoardSkeleton />
      ) : projectMissing ? (
        <EmptyState icon={Compass} title="That project doesn't exist" body="It may have been deleted.">
          <Button nativeButton={false} render={<Link href="/board" />}>Back to all projects</Button>
        </EmptyState>
      ) : meta.projects.length === 0 ? (
        <EmptyState icon={FolderKanban} title="Let's set up your first project" body="Add a client and a project, then the board comes alive.">
          <Button nativeButton={false} render={<Link href="/projects" />}>Create a project</Button>
        </EmptyState>
      ) : (
        <>
          {totalShown === 0 ? (
            <p className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground" role="status">
              No tasks match this view. Clear a filter, switch cycle, or add a task.
            </p>
          ) : null}
          <BoardView
            statuses={statuses}
            lanes={lanes}
            group={filters.group}
            quickAddProjectId={projectId}
          />
        </>
      )}
    </div>
  );
}

function EmptyState({ icon: Icon, title, body, children }: { icon: LucideIcon; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 text-center">
      <div aria-hidden className="grid size-20 place-items-center rounded-3xl bg-card text-primary shadow-xs ring-1 ring-border">
        <Icon className="size-8" />
      </div>
      <h1 className="text-xl font-extrabold">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}
