"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ColumnEditor, ColumnMiniPreview } from "@/components/columns/column-editor";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { draftFromTemplateColumns, validateColumnDrafts, type ColumnDraft } from "@/lib/board/column-draft";
import { confettiBurst } from "@/lib/fun";
import { createProjectWithColumns, fetchColumnTemplates, type ColumnTemplate } from "@/lib/queries/columns";
import { suggestKey } from "@/lib/queries/projects";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Client } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ColorPicker } from "./pickers";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: Client[];
  takenKeys: string[];
  defaultClientId?: string | null;
  onCreated: () => Promise<void>;
};

export function ProjectSetupDialog({ open, onOpenChange, clients, takenKeys, defaultClientId, onCreated }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          const ok = window.confirm("Discard this project?");
          if (!ok) return;
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="flex h-[min(92dvh,56rem)] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        {open ? (
          <SetupWizard
            clients={clients}
            takenKeys={takenKeys}
            defaultClientId={defaultClientId}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SetupWizard({
  clients,
  takenKeys,
  defaultClientId,
  onClose,
  onCreated,
}: {
  clients: Client[];
  takenKeys: string[];
  defaultClientId?: string | null;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const { workspace, myRole } = useIdentity();
  const router = useRouter();
  const supabase = getBrowserSupabase();
  const { data: templates = [] } = useQuery({
    queryKey: ["column-templates", workspace.id],
    queryFn: () => fetchColumnTemplates(supabase, workspace.id),
  });

  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyDirty, setKeyDirty] = useState(false);
  const [clientId, setClientId] = useState<string | null>(defaultClientId ?? null);
  const [color, setColor] = useState("#7C3AED");
  const [emoji, setEmoji] = useState("🎬");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ColumnDraft[]>([]);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [busy, setBusy] = useState(false);

  const defaultTemplate = useMemo(
    () => templates.find((t) => t.isDefault) ?? templates.find((t) => t.name === "Content Production") ?? templates[0] ?? null,
    [templates],
  );

  useEffect(() => {
    if (!templateId && defaultTemplate) {
      setTemplateId(defaultTemplate.id);
      setDrafts(draftFromTemplateColumns(defaultTemplate.columns));
    }
  }, [defaultTemplate, templateId]);

  const pickTemplate = (tpl: ColumnTemplate) => {
    setTemplateId(tpl.id);
    setDrafts(draftFromTemplateColumns(tpl.columns));
    if (!emoji && tpl.emoji) setEmoji(tpl.emoji);
  };

  const issues = validateColumnDrafts(drafts);
  const canCreate = issues.length === 0 && name.trim().length > 0 && /^[A-Z][A-Z0-9]{1,5}$/.test(key);

  const create = async () => {
    if (myRole !== "owner") {
      toast.error("Only workspace owners can create projects.");
      return;
    }
    if (!canCreate) {
      toast.error("Fix the column list before creating.");
      return;
    }
    setBusy(true);
    try {
      const result = await createProjectWithColumns(supabase, workspace.id, {
        name,
        key,
        clientId,
        color,
        description: "",
        startDate,
        endDate,
        emoji,
        columns: drafts,
        saveTemplateName: saveAsTemplate ? templateName || `${name} columns` : null,
      });
      await onCreated();
      void confettiBurst();
      toast.success("Project ready");
      onClose();
      router.push(`/projects/${result.projectId}/board`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the project");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border px-5 py-4">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>Pick a starting board, shape the columns, then go.</DialogDescription>
        </DialogHeader>
        <ol className="mt-3 flex items-center gap-2" aria-label="Setup progress">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-full text-xs font-extrabold",
                  step === n ? "bg-ink text-ink-foreground" : step > n ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {n}
              </span>
              {n < 3 ? <span className="h-px w-6 bg-border" aria-hidden /> : null}
            </li>
          ))}
        </ol>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {step === 1 ? (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
              <div className="grid gap-1.5">
                <Label htmlFor="setup-name">Project name</Label>
                <Input
                  id="setup-name"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!keyDirty) setKey(suggestKey(e.target.value, takenKeys).slice(0, 6));
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="setup-key">Key</Label>
                <Input
                  id="setup-key"
                  className="font-bold uppercase"
                  maxLength={6}
                  value={key}
                  onChange={(e) => {
                    setKeyDirty(true);
                    setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                  }}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Client</Label>
              <OptionSelect
                aria-label="Client"
                value={clientId}
                onValueChange={setClientId}
                noneLabel="Internal"
                options={clients.filter((c) => !c.isArchived).map((c) => ({ value: c.id, label: c.name }))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Emoji</Label>
              <Input value={emoji} maxLength={4} onChange={(e) => setEmoji(e.target.value)} className="w-24" />
            </div>
            <div className="grid gap-1.5">
              <Label>Colour</Label>
              <ColorPicker label="Project colour" value={color} onChange={setColor} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="setup-start">Start</Label>
                <Input id="setup-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="setup-end">End</Label>
                <Input id="setup-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => pickTemplate(tpl)}
                className={cn(
                  "rounded-2xl border border-border bg-card p-3 text-left shadow-xs transition-colors",
                  templateId === tpl.id && "border-ink ring-2 ring-ink/20",
                )}
              >
                <div className="text-base font-extrabold">
                  {tpl.emoji ? `${tpl.emoji} ` : ""}
                  {tpl.name}
                </div>
                {tpl.description ? <p className="mt-0.5 text-xs text-muted-foreground">{tpl.description}</p> : null}
                <div className="mt-2">
                  <ColumnMiniPreview drafts={draftFromTemplateColumns(tpl.columns)} />
                </div>
              </button>
            ))}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_14rem]">
            <ColumnEditor drafts={drafts} onChange={setDrafts} compact />
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Preview</p>
              <ColumnMiniPreview drafts={drafts} />
              <label className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm">
                <Checkbox checked={saveAsTemplate} onCheckedChange={(v) => setSaveAsTemplate(Boolean(v))} />
                <span className="grid gap-1.5">
                  <span className="font-semibold">Save these columns as a template</span>
                  {saveAsTemplate ? (
                    <Input
                      placeholder="Template name"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                    />
                  ) : null}
                </span>
              </label>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2 border-t border-border px-5 py-3">
        {step > 1 ? (
          <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
        ) : (
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          {step < 3 ? (
            <Button
              type="button"
              disabled={step === 1 && (!name.trim() || !/^[A-Z][A-Z0-9]{1,5}$/.test(key))}
              onClick={() => setStep((s) => s + 1)}
            >
              Continue
            </Button>
          ) : (
            <Button type="button" disabled={!canCreate || busy} onClick={() => void create()}>
              {busy ? "Creating…" : "Create project"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
