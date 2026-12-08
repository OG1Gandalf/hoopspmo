"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, AtSign, Mail, MoreHorizontal, Pencil, Phone, Plus, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import {
  createClient, deleteClient, deleteProject, setClientArchived, setProjectStatus, updateClient, updateProject,
  type ClientInput, type ProjectInput,
} from "@/lib/queries/projects";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Client, Project } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ClientDialog } from "./client-dialog";
import { ConfirmDeleteDialog } from "./confirm-delete-dialog";
import { ProjectDialog } from "./project-dialog";
import { ProjectSetupDialog } from "./project-setup-dialog";

type Dialogs =
  | { kind: "client"; client: Client | null }
  | { kind: "project"; project: Project | null; clientId?: string | null }
  | { kind: "delete-client"; client: Client }
  | { kind: "delete-project"; project: Project }
  | null;

export function ProjectsPage() {
  const { workspace, me, isOwner } = useIdentity();
  const queryClient = useQueryClient();
  const { meta, isLoading, error } = useWorkspaceMeta();
  const { tasks } = useTasks();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupClientId, setSetupClientId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const actorId = me?.id ?? null;

  const openNewProject = (clientId?: string | null) => {
    if (!isOwner) {
      toast.error("Only workspace owners can create projects.");
      return;
    }
    setSetupClientId(clientId ?? null);
    setSetupOpen(true);
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) });
  const supabase = getBrowserSupabase();
  const attempt = async (action: () => Promise<void>, success?: string) => {
    try {
      await action();
      await refresh();
      if (success) toast.success(success);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  const openCount = (projectId: string) => tasks.filter((t) => t.projectId === projectId).length;

  const visibleClients = meta.clients.filter((c) => showArchived || !c.isArchived);
  const projectsOf = (clientId: string | null) =>
    meta.projects.filter((p) => p.clientId === clientId && (showArchived || p.status !== "completed"));
  const internal = projectsOf(null);
  const archivedCount =
    meta.clients.filter((c) => c.isArchived).length + meta.projects.filter((p) => p.status === "completed").length;

  if (error) return <p role="alert" className="font-semibold text-destructive">{error.message}</p>;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Clients &amp; projects</h1>
          <p className="text-sm text-muted-foreground">Every project is a board. Every client gets a colour.</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDialog({ kind: "client", client: null })}>
            <Plus aria-hidden /> New client
          </Button>
          <Button onClick={() => openNewProject()} disabled={!isOwner} title={isOwner ? undefined : "Only owners can create projects"}>
            <Plus aria-hidden /> New project
          </Button>
        </div>
      </div>

      {archivedCount > 0 ? (
        <Button variant="ghost" size="sm" aria-pressed={showArchived} onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? "Hide" : "Show"} archived ({archivedCount})
        </Button>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : visibleClients.length === 0 && internal.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center gap-3 py-10 text-center">
            <p className="text-sm font-bold text-muted-foreground">Get started</p>
            <p className="font-bold">No clients yet</p>
            <p className="text-sm text-muted-foreground">Add your first client, then a project for them.</p>
            <Button onClick={() => setDialog({ kind: "client", client: null })}>Add a client</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleClients.map((client) => (
            <Card key={client.id} className={cn("overflow-hidden", client.isArchived && "opacity-60")}>
              <div aria-hidden className="h-2" style={{ backgroundColor: client.brandColor }} />
              <CardContent className="space-y-3 pt-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-extrabold">
                      {client.name} {client.isArchived ? <span className="text-xs font-semibold text-muted-foreground">(archived)</span> : null}
                    </h2>
                    <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {client.contactName ? <li className="inline-flex items-center gap-1"><UserRound className="size-3.5" aria-hidden />{client.contactName}</li> : null}
                      {client.contactPhone ? <li className="inline-flex items-center gap-1"><Phone className="size-3.5" aria-hidden />{client.contactPhone}</li> : null}
                      {client.contactEmail ? <li className="inline-flex items-center gap-1"><Mail className="size-3.5" aria-hidden />{client.contactEmail}</li> : null}
                      {client.instagramHandle ? <li className="inline-flex items-center gap-1"><AtSign className="size-3.5" aria-hidden />{client.instagramHandle.replace(/^@+/, "")}</li> : null}
                    </ul>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${client.name}`} />}>
                      <MoreHorizontal aria-hidden />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setDialog({ kind: "client", client })}><Pencil aria-hidden /> Edit</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => openNewProject(client.id)}><Plus aria-hidden /> Add project</DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => void attempt(() => setClientArchived(supabase, client.id, !client.isArchived, actorId), client.isArchived ? "Client restored" : "Client archived")}
                      >
                        {client.isArchived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />} {client.isArchived ? "Restore" : "Archive"}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onClick={() => setDialog({ kind: "delete-client", client })}><Trash2 aria-hidden /> Delete…</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <ProjectList
                  projects={projectsOf(client.id)}
                  openCount={openCount}
                  onEdit={(project) => setDialog({ kind: "project", project })}
                  onToggleArchive={(project) =>
                    void attempt(() => setProjectStatus(supabase, project.id, project.status === "completed" ? "active" : "completed", actorId))
                  }
                  onDelete={(project) => setDialog({ kind: "delete-project", project })}
                />
              </CardContent>
            </Card>
          ))}

          {internal.length > 0 ? (
            <Card>
              <div aria-hidden className="h-2 bg-muted" />
              <CardContent className="space-y-3 pt-4">
                <h2 className="text-lg font-extrabold">Internal / no client</h2>
                <ProjectList
                  projects={internal}
                  openCount={openCount}
                  onEdit={(project) => setDialog({ kind: "project", project })}
                  onToggleArchive={(project) =>
                    void attempt(() => setProjectStatus(supabase, project.id, project.status === "completed" ? "active" : "completed", actorId))
                  }
                  onDelete={(project) => setDialog({ kind: "delete-project", project })}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}

      <ClientDialog
        open={dialog?.kind === "client"}
        onOpenChange={(open) => !open && setDialog(null)}
        client={dialog?.kind === "client" ? dialog.client : null}
        onSubmit={async (input: ClientInput) => {
          const editing = dialog?.kind === "client" ? dialog.client : null;
          if (editing) await updateClient(supabase, editing.id, input, actorId);
          else await createClient(supabase, workspace.id, input, actorId);
          await refresh();
          toast.success(editing ? "Client saved" : `${input.name} added`);
        }}
      />
      <ProjectDialog
        open={dialog?.kind === "project" && Boolean(dialog.project)}
        onOpenChange={(open) => !open && setDialog(null)}
        project={dialog?.kind === "project" ? dialog.project : null}
        clients={meta.clients}
        defaultClientId={null}
        takenKeys={meta.projects.filter((p) => !(dialog?.kind === "project" && dialog.project?.id === p.id)).map((p) => p.key)}
        onSubmit={async (input: ProjectInput) => {
          const editing = dialog?.kind === "project" ? dialog.project : null;
          if (!editing) return;
          await updateProject(supabase, editing.id, input, actorId);
          await refresh();
          toast.success("Project saved");
        }}
      />
      <ProjectSetupDialog
        open={setupOpen}
        onOpenChange={setSetupOpen}
        clients={meta.clients}
        defaultClientId={setupClientId}
        takenKeys={meta.projects.map((p) => p.key)}
        onCreated={async () => {
          await refresh();
        }}
      />
      <ConfirmDeleteDialog
        open={dialog?.kind === "delete-client"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`Delete ${dialog?.kind === "delete-client" ? dialog.client.name : "client"}?`}
        description="The client is removed from the app. Its projects stay, but lose their client colour."
        onConfirm={() => attempt(() => deleteClient(supabase, (dialog?.kind === "delete-client" ? dialog.client.id : ""), actorId), "Client deleted")}
      />
      <ConfirmDeleteDialog
        open={dialog?.kind === "delete-project"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={`Delete ${dialog?.kind === "delete-project" ? dialog.project.name : "project"}?`}
        description="The project and its tasks disappear from the board. (They are soft-deleted, so they can be restored from the database.)"
        onConfirm={() => attempt(() => deleteProject(supabase, (dialog?.kind === "delete-project" ? dialog.project.id : ""), actorId), "Project deleted")}
      />
    </div>
  );
}

type ListProps = {
  projects: Project[];
  openCount: (projectId: string) => number;
  onEdit: (project: Project) => void;
  onToggleArchive: (project: Project) => void;
  onDelete: (project: Project) => void;
};

function ProjectList({ projects, openCount, onEdit, onToggleArchive, onDelete }: ListProps) {
  if (projects.length === 0) return <p className="text-sm text-muted-foreground">No projects yet.</p>;
  return (
    <ul className="space-y-1.5">
      {projects.map((p) => (
        <li key={p.id} className={cn("flex items-center gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5", p.status === "completed" && "opacity-60")}>
          <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
          <Link href={`/projects/${p.id}/board`} className="min-w-0 flex-1 rounded outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="block truncate text-sm font-bold">{p.name}</span>
            <span className="text-xs text-muted-foreground">{p.key} · {openCount(p.id)} tasks{p.status === "completed" ? " · archived" : ""}</span>
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label={`Actions for ${p.name}`} />}>
              <MoreHorizontal aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(p)}><Pencil aria-hidden /> Edit</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onToggleArchive(p)}>
                {p.status === "completed" ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />} {p.status === "completed" ? "Restore" : "Archive"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => onDelete(p)}><Trash2 aria-hidden /> Delete…</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      ))}
    </ul>
  );
}
