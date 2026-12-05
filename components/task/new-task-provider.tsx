"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { statusesForBoard } from "@/lib/board/columns";
import { planInsert, sortByBoardRank } from "@/lib/board/ranks";
import { PRIORITIES, TASK_TYPES } from "@/lib/domain";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { enabledTaskTypes } from "@/lib/settings";
import { PRIORITY_KEYS, TASK_TYPE_KEYS, type TaskPriority, type TaskType } from "@/lib/types";

export type NewTaskPreset = { projectId?: string; statusId?: string };

type Ctx = { openNewTask: (preset?: NewTaskPreset) => void };
const NewTaskContext = createContext<Ctx>({ openNewTask: () => {} });

export function useNewTask() {
  return useContext(NewTaskContext);
}

export function NewTaskProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; preset: NewTaskPreset; nonce: number }>({
    open: false,
    preset: {},
    nonce: 0,
  });
  const openNewTask = useCallback(
    (preset: NewTaskPreset = {}) => setState((s) => ({ open: true, preset, nonce: s.nonce + 1 })),
    [],
  );
  const value = useMemo(() => ({ openNewTask }), [openNewTask]);

  return (
    <NewTaskContext.Provider value={value}>
      {children}
      <Dialog open={state.open} onOpenChange={(open) => setState((s) => ({ ...s, open }))}>
        <DialogContent className="sm:max-w-lg">
          <NewTaskForm
            key={state.nonce}
            preset={state.preset}
            onDone={() => setState((s) => ({ ...s, open: false }))}
          />
        </DialogContent>
      </Dialog>
    </NewTaskContext.Provider>
  );
}

const schema = z.object({
  title: z.string().trim().min(1, "Give the task a title"),
  projectId: z.string().min(1, "Pick a project"),
  statusId: z.string().min(1, "Pick a status"),
  type: z.enum(TASK_TYPE_KEYS),
  priority: z.enum(PRIORITY_KEYS),
  assigneeId: z.string().nullable(),
  dueDate: z.string(),
});
type FormValues = z.infer<typeof schema>;

function NewTaskForm({ preset, onDone }: { preset: NewTaskPreset; onDone: () => void }) {
  const pathname = usePathname();
  const { me, team, workspace } = useIdentity();
  const { meta } = useWorkspaceMeta();
  const { tasks } = useTasks();
  const { createTask } = useTaskActions();
  const { openTask } = useOpenTask();
  const typeOptions = enabledTaskTypes(workspace.settings);

  const projects = meta.projects.filter((p) => p.status !== "completed");
  const routeProject = /^\/projects\/([^/]+)/.exec(pathname)?.[1];
  const defaultProjectId =
    preset.projectId ?? (projects.some((p) => p.id === routeProject) ? routeProject : undefined) ?? projects[0]?.id ?? "";
  const firstStatus = (projectId: string) => statusesForBoard(meta, projectId)[0]?.id ?? "";

  const {
    register, control, handleSubmit, setValue, formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      projectId: defaultProjectId,
      statusId: preset.statusId ?? firstStatus(defaultProjectId),
      type: "other",
      priority: "medium",
      assigneeId: me?.id ?? null,
      dueDate: "",
    },
  });

  const projectId = useWatch({ control, name: "projectId" });
  const statuses = statusesForBoard(meta, projectId || null);

  const onSubmit = handleSubmit(async (values) => {
    const column = sortByBoardRank(tasks.filter((t) => t.projectId === values.projectId && t.statusId === values.statusId));
    const created = await createTask({
      projectId: values.projectId,
      title: values.title,
      statusId: values.statusId,
      type: values.type as TaskType,
      priority: values.priority as TaskPriority,
      assigneeId: values.assigneeId,
      dueDate: values.dueDate || null,
      cycleId: meta.cycles.find((c) => c.status === "active")?.id ?? null,
      boardRank: planInsert(column, column.length).rank,
    });
    if (!created) return;
    onDone();
    toast.success(`Created ${created.key}`, { action: { label: "Open", onClick: () => openTask(created.key) } });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>New task</DialogTitle>
        <DialogDescription>Add it now, polish the details later.</DialogDescription>
      </DialogHeader>

      <div className="grid gap-1.5">
        <Label htmlFor="new-task-title">Title</Label>
        <Input
          id="new-task-title"
          autoFocus
          placeholder="e.g. Diwali sale reel for Vega Helmets"
          aria-invalid={Boolean(errors.title)}
          {...register("title")}
        />
        {errors.title ? <p role="alert" className="text-xs font-semibold text-destructive">{errors.title.message}</p> : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label>Project</Label>
          <Controller
            control={control}
            name="projectId"
            render={({ field }) => (
              <OptionSelect
                aria-label="Project"
                value={field.value || null}
                onValueChange={(next) => {
                  field.onChange(next ?? "");
                  setValue("statusId", firstStatus(next ?? ""));
                }}
                placeholder="Pick a project"
                options={projects.map((p) => ({ value: p.id, label: p.name }))}
              />
            )}
          />
          {errors.projectId ? <p role="alert" className="text-xs font-semibold text-destructive">{errors.projectId.message}</p> : null}
        </div>
        <div className="grid gap-1.5">
          <Label>Status</Label>
          <Controller
            control={control}
            name="statusId"
            render={({ field }) => (
              <OptionSelect
                aria-label="Status"
                value={field.value || null}
                onValueChange={(next) => field.onChange(next ?? "")}
                options={statuses.map((s) => ({ value: s.id, label: s.name }))}
              />
            )}
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Type</Label>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <OptionSelect
                aria-label="Type"
                value={field.value}
                onValueChange={(next) => field.onChange(next ?? "other")}
                options={typeOptions.map((t) => ({ value: t, label: TASK_TYPES[t].label }))}
              />
            )}
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Priority</Label>
          <Controller
            control={control}
            name="priority"
            render={({ field }) => (
              <OptionSelect
                aria-label="Priority"
                value={field.value}
                onValueChange={(next) => field.onChange(next ?? "medium")}
                options={PRIORITY_KEYS.map((p) => ({ value: p, label: PRIORITIES[p].label }))}
              />
            )}
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Assignee</Label>
          <Controller
            control={control}
            name="assigneeId"
            render={({ field }) => (
              <OptionSelect
                aria-label="Assignee"
                value={field.value}
                onValueChange={field.onChange}
                noneLabel="Unassigned"
                options={team.map((m) => ({
                  value: m.id,
                  label: (
                    <span className="flex items-center gap-2">
                      <PersonAvatar person={m} size="sm" /> {m.full_name}
                    </span>
                  ),
                }))}
              />
            )}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="new-task-due">Due date</Label>
          <Input id="new-task-due" type="date" {...register("dueDate")} />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating…" : "Create task"}
        </Button>
      </DialogFooter>
    </form>
  );
}
