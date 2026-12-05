"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { suggestKey, type ProjectInput } from "@/lib/queries/projects";
import type { Client, Project } from "@/lib/types";
import { ColorPicker } from "./pickers";

const schema = z
  .object({
    name: z.string().trim().min(1, "Give the project a name").max(80),
    key: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,9}$/, "2–10 letters or digits, starting with a letter"),
    clientId: z.string().nullable(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    description: z.string().max(2000),
    startDate: z.string(),
    endDate: z.string(),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    path: ["endDate"],
    message: "The end date can't be before the start date",
  });

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  clients: Client[];
  /** Keys already in use (excluding this project's own). */
  takenKeys: string[];
  defaultClientId?: string | null;
  onSubmit: (input: ProjectInput) => Promise<void>;
};

export function ProjectDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {props.open ? <ProjectForm key={props.project?.id ?? "new"} {...props} onClose={() => props.onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({ project, clients, takenKeys, defaultClientId, onSubmit, onClose }: Props & { onClose: () => void }) {
  const {
    register, control, handleSubmit, setValue, getFieldState, formState: { errors, isSubmitting },
  } = useForm<ProjectInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: project?.name ?? "",
      key: project?.key ?? "",
      clientId: project?.clientId ?? defaultClientId ?? null,
      color: project?.color ?? "#7C3AED",
      description: project?.description ?? "",
      startDate: project?.startDate ?? "",
      endDate: project?.endDate ?? "",
    },
  });

  const nameField = register("name", {
    onChange: (e) => {
      // Suggest a key while typing, until the person edits the key themselves.
      if (!project && !getFieldState("key").isDirty) setValue("key", suggestKey(e.target.value, takenKeys));
    },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the project");
    }
  });

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <DialogHeader>
        <DialogTitle>{project ? "Edit project" : "New project"}</DialogTitle>
        <DialogDescription>The key becomes the prefix of every task, like VEGA-12.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div className="grid gap-1.5">
          <Label htmlFor="project-name">Project name</Label>
          <Input id="project-name" autoFocus aria-invalid={Boolean(errors.name)} {...nameField} />
          {errors.name ? <p role="alert" className="text-xs font-semibold text-destructive">{errors.name.message}</p> : null}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="project-key">Key</Label>
          <Input
            id="project-key"
            maxLength={10}
            className="font-bold uppercase"
            aria-invalid={Boolean(errors.key)}
            {...register("key", { onChange: (e) => setValue("key", e.target.value.toUpperCase(), { shouldDirty: true }) })}
          />
        </div>
      </div>
      {errors.key ? <p role="alert" className="-mt-2 text-xs font-semibold text-destructive">{errors.key.message}</p> : null}
      {project ? (
        <p className="-mt-1 text-xs text-muted-foreground">Changing the key renames how tasks are shown (VEGA-12 becomes NEWKEY-12).</p>
      ) : null}

      <div className="grid gap-1.5">
        <Label>Client</Label>
        <Controller
          control={control}
          name="clientId"
          render={({ field }) => (
            <OptionSelect
              aria-label="Client"
              value={field.value}
              onValueChange={field.onChange}
              noneLabel="No client (internal)"
              options={clients.filter((c) => !c.isArchived || c.id === field.value).map((c) => ({ value: c.id, label: c.name }))}
            />
          )}
        />
      </div>
      <div className="grid gap-1.5">
        <Label>Colour</Label>
        <Controller control={control} name="color" render={({ field }) => <ColorPicker label="Project colour" value={field.value} onChange={field.onChange} />} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="project-start">Start date</Label>
          <Input id="project-start" type="date" {...register("startDate")} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="project-end">End date</Label>
          <Input id="project-end" type="date" aria-invalid={Boolean(errors.endDate)} {...register("endDate")} />
          {errors.endDate ? <p role="alert" className="text-xs font-semibold text-destructive">{errors.endDate.message}</p> : null}
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="project-desc">Description</Label>
        <Textarea id="project-desc" rows={3} {...register("description")} />
      </div>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : project ? "Save changes" : "Create project"}</Button>
      </DialogFooter>
    </form>
  );
}
