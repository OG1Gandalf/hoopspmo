"use client";

import { useQuery } from "@tanstack/react-query";
import { Camera, FileText, Folder, Link2, Paperclip, Play, Trash2, UploadCloud } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { classifyLink, formatBytes, normalizeUrl, validateAttachment } from "@/lib/attachments";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useAttachments, useRefreshTask } from "@/lib/hooks/use-task-detail";
import {
  addLinkAttachment, removeAttachment, signedAttachmentUrl, uploadAttachment, type TaskAttachment,
} from "@/lib/queries/task-details";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { TaskCard } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TaskAttachments({ task }: { task: TaskCard }) {
  const { workspace, me } = useIdentity();
  const refresh = useRefreshTask();
  const { data: attachments = [], isPending } = useAttachments(task.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [link, setLink] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const key = queryKeys.attachments(task.id);

  const upload = async (files: File[]) => {
    for (const file of files) {
      const problem = validateAttachment(file);
      if (problem) {
        toast.error(problem);
        continue;
      }
      setBusy(file.name);
      try {
        await uploadAttachment(getBrowserSupabase(), {
          workspaceId: workspace.id, taskId: task.id, file, uploadedBy: me?.id ?? null,
        });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : `Couldn't upload ${file.name}`);
      }
    }
    setBusy(null);
    await refresh(task.id, [key]);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    void upload(Array.from(event.dataTransfer.files));
  };

  const addLink = async () => {
    const url = normalizeUrl(link);
    if (!url) {
      toast.error("That doesn't look like a web link (try https://…)");
      return;
    }
    try {
      await addLinkAttachment(getBrowserSupabase(), {
        workspaceId: workspace.id, taskId: task.id, url, title: classifyLink(url).label, uploadedBy: me?.id ?? null,
      });
      setLink("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't add the link");
    }
    await refresh(task.id, [key]);
  };

  const remove = async (attachment: TaskAttachment) => {
    try {
      await removeAttachment(getBrowserSupabase(), attachment);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't remove it");
    }
    await refresh(task.id, [key]);
  };

  return (
    <section aria-labelledby="attach-heading" className="space-y-2">
      <h3 id="attach-heading" className="flex items-center gap-1.5 text-sm font-extrabold">
        <Paperclip className="size-4" aria-hidden /> Attachments
        {attachments.length > 0 ? <span className="text-xs font-bold text-muted-foreground">{attachments.length}</span> : null}
      </h3>

      {isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}

      {attachments.length > 0 ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {attachments.map((a) => (
            <AttachmentCard key={a.id} attachment={a} onRemove={() => void remove(a)} />
          ))}
        </ul>
      ) : null}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center gap-1 rounded-xl border-2 border-dashed border-border p-3 text-center text-sm text-muted-foreground transition-colors",
          dragOver && "border-primary bg-primary/5",
        )}
      >
        <UploadCloud className="size-5" aria-hidden />
        {busy ? (
          <p role="status">Uploading {busy}…</p>
        ) : (
          <p>
            Drop files here or{" "}
            <button type="button" onClick={() => fileInput.current?.click()} className="font-bold text-primary underline-offset-2 hover:underline">
              browse
            </button>{" "}
            <span className="text-xs">(up to 50 MB)</span>
          </p>
        )}
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          aria-label="Upload files"
          onChange={(e) => {
            void upload(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void addLink();
        }}
      >
        <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a Drive, YouTube or Instagram link…" aria-label="Link to attach" />
        <Button type="submit" variant="secondary" disabled={!link.trim()}>
          <Link2 aria-hidden /> Add link
        </Button>
      </form>
    </section>
  );
}

function AttachmentCard({ attachment, onRemove }: { attachment: TaskAttachment; onRemove: () => void }) {
  const isImage = attachment.mimeType?.startsWith("image/") === true;
  const path = attachment.storagePath;

  const signed = useQuery({
    queryKey: ["attachment-url", path],
    queryFn: () => signedAttachmentUrl(getBrowserSupabase(), path ?? ""),
    enabled: Boolean(path) && isImage,
    staleTime: 50 * 60 * 1000,
  });

  const open = async () => {
    if (attachment.linkUrl) {
      window.open(attachment.linkUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (!path) return;
    try {
      window.open(await signedAttachmentUrl(getBrowserSupabase(), path), "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't open the file");
    }
  };

  const kind = attachment.linkUrl ? classifyLink(attachment.linkUrl) : null;

  return (
    <li className="group flex items-center gap-2.5 rounded-xl border border-border bg-card p-2">
      <button
        type="button"
        onClick={() => void open()}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {isImage && signed.data ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed storage URL, not optimisable by next/image
          <img src={signed.data} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
        ) : (
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-xl">
            {kind ? <LinkKindIcon kind={kind.kind} /> : <FileText className="size-5 text-muted-foreground" />}
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{attachment.fileName}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {kind ? (attachment.linkUrl ? new URL(attachment.linkUrl).hostname : kind.label) : attachment.sizeBytes !== null ? formatBytes(attachment.sizeBytes) : ""}
          </span>
        </span>
      </button>
      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${attachment.fileName}`} onClick={onRemove}>
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
}

function LinkKindIcon({ kind }: { kind: "drive" | "youtube" | "instagram" | "link" }) {
  const Icon = kind === "drive" ? Folder : kind === "youtube" ? Play : kind === "instagram" ? Camera : Link2;
  return <Icon className="size-5 text-muted-foreground" aria-hidden />;
}
