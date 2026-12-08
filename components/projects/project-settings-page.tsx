"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ColumnEditor } from "@/components/columns/column-editor";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { validateColumnDrafts, type ColumnDraft } from "@/lib/board/column-draft";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import {
  addProjectAdmin,
  canEditProjectColumns,
  fetchProjectAdmins,
  removeProjectAdmin,
  saveProjectColumns,
} from "@/lib/queries/columns";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { WorkflowStatus } from "@/lib/types";

function toDrafts(statuses: WorkflowStatus[]): ColumnDraft[] {
  return statuses.map((s) => ({
    key: s.id,
    id: s.id,
    name: s.name,
    emoji: s.emoji ?? "",
    color: s.color,
    category: s.category,
    position: s.position,
    wipLimit: s.wipLimit,
    wipEnabled: s.wipLimit != null,
    showsOnCalendar: Boolean(s.showsOnCalendar),
  }));
}

export function ProjectSettingsPage({ projectId }: { projectId: string }) {
  const { workspace, me, isOwner, team } = useIdentity();
  const { meta, isLoading } = useWorkspaceMeta();
  const { tasks } = useTasks();
  const queryClient = useQueryClient();
  const project = meta.projects.find((p) => p.id === projectId) ?? null;
  const statuses = meta.statuses.filter((s) => s.projectId === projectId);
  const [drafts, setDrafts] = useState<ColumnDraft[] | null>(null);
  const [removed, setRemoved] = useState<{ id: string; moveTo: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [addAdminId, setAddAdminId] = useState<string | null>(null);

  const { data: canEdit = false } = useQuery({
    queryKey: ["can-edit-columns", projectId],
    queryFn: () => canEditProjectColumns(getBrowserSupabase(), projectId),
  });
  const { data: admins = [], refetch: refetchAdmins } = useQuery({
    queryKey: ["project-admins", projectId],
    queryFn: () => fetchProjectAdmins(getBrowserSupabase(), projectId),
  });

  const activeDrafts = drafts ?? toDrafts(statuses);
  const issues = validateColumnDrafts(activeDrafts);
  const taskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of tasks) {
      if (t.projectId !== projectId) continue;
      counts[t.statusId] = (counts[t.statusId] ?? 0) + 1;
    }
    return counts;
  }, [tasks, projectId]);

  const adminIds = new Set(admins.map((a) => a.userId));
  const candidates = team.filter((m) => !adminIds.has(m.id));

  const saveColumns = async () => {
    if (!canEdit) {
      toast.error("Only project admins can edit columns");
      return;
    }
    if (issues.length) {
      toast.error("Fix the column list before saving.");
      return;
    }
    setBusy(true);
    try {
      const supabase = getBrowserSupabase();
      await saveProjectColumns(
        supabase,
        workspace.id,
        projectId,
        activeDrafts,
        removed.map((r) => r.id),
        Object.fromEntries(removed.filter((r) => r.moveTo).map((r) => [r.id, r.moveTo!])),
      );
      setRemoved([]);
      setDrafts(null);
      await queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) });
      toast.success("Columns saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <Skeleton className="h-64 rounded-2xl" />;
  if (!project) {
    return (
      <p role="alert" className="font-semibold text-destructive">
        Project not found. <Link href="/projects" className="underline">Back</Link>
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{project.key}</p>
          <h1 className="text-2xl font-extrabold tracking-tight">{project.name}</h1>
          <p className="text-sm text-muted-foreground">Project settings</p>
        </div>
        <Button variant="outline" className="ml-auto rounded-xl" nativeButton={false} render={<Link href={`/projects/${projectId}/board`} />}>
          Open board
        </Button>
      </div>

      <Tabs defaultValue="columns">
        <TabsList>
          <TabsTrigger value="columns">Columns</TabsTrigger>
          <TabsTrigger value="admins">Project admins</TabsTrigger>
        </TabsList>
        <TabsContent value="columns" className="space-y-3 rounded-2xl bg-card p-4 shadow-xs">
          {!canEdit ? (
            <p className="text-sm text-muted-foreground">Columns are managed by project admins.</p>
          ) : (
            <>
              <ColumnEditor
                drafts={activeDrafts}
                onChange={setDrafts}
                taskCounts={taskCounts}
                onRequestRemove={(draft, moveTo) => {
                  if (draft.id) setRemoved((prev) => [...prev, { id: draft.id!, moveTo }]);
                }}
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => { setDrafts(null); setRemoved([]); }}>
                  Cancel
                </Button>
                <Button disabled={busy || issues.length > 0} onClick={() => void saveColumns()}>
                  {busy ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </>
          )}
        </TabsContent>
        <TabsContent value="admins" className="space-y-3 rounded-2xl bg-card p-4 shadow-xs">
          <p className="text-sm text-muted-foreground">
            Project admins can edit this board&apos;s columns. Workspace owners can always step in.
          </p>
          <ul className="space-y-2">
            {admins.map((admin) => {
              const person = team.find((m) => m.id === admin.userId);
              return (
                <li key={admin.userId} className="flex items-center gap-2 rounded-xl bg-muted/50 px-3 py-2">
                  <span className="flex-1 text-sm font-semibold">{person?.full_name ?? admin.userId}</span>
                  {isOwner ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void removeProjectAdmin(getBrowserSupabase(), projectId, admin.userId)
                          .then(() => refetchAdmins())
                          .then(() => toast.success("Removed"))
                          .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn't remove"))
                      }
                    >
                      Remove
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {isOwner ? (
            <div className="flex flex-wrap gap-2">
              <OptionSelect
                aria-label="Add project admin"
                className="min-w-48 flex-1"
                value={addAdminId}
                onValueChange={setAddAdminId}
                noneLabel="Choose a teammate"
                options={candidates.map((m) => ({ value: m.id, label: m.full_name }))}
              />
              <Button
                disabled={!addAdminId}
                onClick={() =>
                  void addProjectAdmin(getBrowserSupabase(), projectId, addAdminId!, me?.id ?? null)
                    .then(() => refetchAdmins())
                    .then(() => {
                      setAddAdminId(null);
                      toast.success("Admin added");
                    })
                    .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Couldn't add"))
                }
              >
                Add admin
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Only workspace owners can change project admins.</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
