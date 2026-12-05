"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
};

/** Deleting asks you to type DELETE, so it can't happen by accident. */
export function ConfirmDeleteDialog({ open, onOpenChange, title, description, onConfirm }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? <Body title={title} description={description} onConfirm={onConfirm} onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function Body({ title, description, onConfirm, onClose }: Omit<Props, "open" | "onOpenChange"> & { onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text !== "DELETE") return;
        setBusy(true);
        await onConfirm();
        setBusy(false);
        onClose();
      }}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <label className="grid gap-1.5 text-sm font-semibold">
        Type DELETE to confirm
        <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </label>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="destructive" disabled={text !== "DELETE" || busy}>{busy ? "Deleting…" : "Delete"}</Button>
      </DialogFooter>
    </form>
  );
}
