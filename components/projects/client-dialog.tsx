"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ClientInput } from "@/lib/queries/projects";
import type { Client } from "@/lib/types";
import { ColorPicker } from "./pickers";

const schema = z.object({
  name: z.string().trim().min(1, "Give the client a name").max(80),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  contactName: z.string().max(80),
  contactPhone: z.string().max(40),
  contactEmail: z.union([z.literal(""), z.email("That email doesn't look right")]),
  instagramHandle: z.string().max(60),
  notes: z.string().max(2000),
});

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: Client | null;
  onSubmit: (input: ClientInput) => Promise<void>;
};

export function ClientDialog({ open, onOpenChange, client, onSubmit }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open ? <ClientForm key={client?.id ?? "new"} client={client} onSubmit={onSubmit} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ClientForm({ client, onSubmit, onClose }: { client: Client | null; onSubmit: Props["onSubmit"]; onClose: () => void }) {
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useForm<ClientInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: client?.name ?? "",
      brandColor: client?.brandColor ?? "#7C3AED",
      contactName: client?.contactName ?? "",
      contactPhone: client?.contactPhone ?? "",
      contactEmail: client?.contactEmail ?? "",
      instagramHandle: client?.instagramHandle ?? "",
      notes: client?.notes ?? "",
    },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the client");
    }
  });

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <DialogHeader>
        <DialogTitle>{client ? "Edit client" : "New client"}</DialogTitle>
        <DialogDescription>Brand colour shows up as the stripe on this client&apos;s task cards.</DialogDescription>
      </DialogHeader>
      <Field label="Client name" error={errors.name?.message}>
        <Input autoFocus aria-invalid={Boolean(errors.name)} {...register("name")} />
      </Field>
      <div className="grid gap-1.5">
        <Label>Brand colour</Label>
        <Controller control={control} name="brandColor" render={({ field }) => <ColorPicker label="Brand colour" value={field.value} onChange={field.onChange} />} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Contact person"><Input {...register("contactName")} /></Field>
        <Field label="Phone"><Input type="tel" {...register("contactPhone")} /></Field>
        <Field label="Email" error={errors.contactEmail?.message}><Input type="email" aria-invalid={Boolean(errors.contactEmail)} {...register("contactEmail")} /></Field>
        <Field label="Instagram"><Input placeholder="@handle" {...register("instagramHandle")} /></Field>
      </div>
      <Field label="Notes"><Textarea rows={3} {...register("notes")} /></Field>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : client ? "Save changes" : "Create client"}</Button>
      </DialogFooter>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
      {error ? <p role="alert" className="text-xs font-semibold text-destructive">{error}</p> : null}
    </div>
  );
}
