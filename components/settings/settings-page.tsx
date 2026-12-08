"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Copy, Download, FolderKanban, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ColumnEditor } from "@/components/columns/column-editor";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv, downloadFile } from "@/lib/csv";
import { draftFromTemplateColumns, validateColumnDrafts, type ColumnDraft } from "@/lib/board/column-draft";
import { TASK_TYPES } from "@/lib/domain";
import { setSoundsEnabled } from "@/lib/fun";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import {
  deleteColumnTemplate,
  fetchColumnTemplates,
  saveColumnTemplate,
  setDefaultColumnTemplate,
  setOnlyOwnersEditColumns,
  updateColumnTemplate,
  type ColumnTemplate,
} from "@/lib/queries/columns";
import { createLabel } from "@/lib/queries/task-details";
import {
  deleteLabel,
  exportWorkspaceData,
  fetchTrash,
  patchWorkspace,
  restoreTrashItem,
  updateLabel,
  type TrashItem,
} from "@/lib/queries/settings";
import { getEmailAdminPanel, sendTestEmailToMe } from "@/app/actions/email";
import { readPrefs, writePrefs } from "@/lib/settings";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { TASK_TYPE_KEYS, type TaskType } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const COLORS = ["#94A3B8", "#38BDF8", "#F59E0B", "#EC4899", "#22C55E", "#7C3AED", "#F43F5E", "#0EA5E9"];

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Workspace, board templates, labels, trash and export.</p>
      </header>
      <WorkspaceSection />
      <StatusesSection />
      <TemplatesSection />
      <LabelsSection />
      <TypesSection />
      <ClientsProjectsSection />
      <TrashSection />
      <ExportSection />
      <EmailSettingsSection />
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5 shadow-xs">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold">{label}</span>
      {children}
    </label>
  );
}

function WorkspaceSection() {
  const { workspace } = useIdentity();
  const router = useRouter();
  const prefs = readPrefs(workspace.settings);
  const [name, setName] = useState(workspace.name);
  const [timezone, setTimezone] = useState(workspace.timezone);
  const [weekStartsOn, setWeekStartsOn] = useState(String(workspace.week_starts_on));
  const [standupReminder, setStandupReminder] = useState(prefs.standupReminder);
  const [storyPoints, setStoryPoints] = useState(prefs.storyPointsEnabled);
  const [sounds, setSounds] = useState(prefs.soundsEnabled);
  const [leaderboard, setLeaderboard] = useState(prefs.leaderboardEnabled);
  const [autoRollover, setAutoRollover] = useState(prefs.autoRollover);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const settings = writePrefs(workspace.settings, {
        storyPointsEnabled: storyPoints,
        soundsEnabled: sounds,
        leaderboardEnabled: leaderboard,
        autoRollover,
        standupReminder,
        disabledTaskTypes: prefs.disabledTaskTypes,
      });
      await patchWorkspace(getBrowserSupabase(), workspace.id, {
        name: name.trim() || workspace.name,
        timezone: timezone.trim() || workspace.timezone,
        week_starts_on: Number(weekStartsOn),
        settings,
      });
      setSoundsEnabled(sounds);
      toast.success("Workspace saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="Workspace" description="Shared preferences for everyone.">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Timezone">
          <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Asia/Kolkata" />
        </Field>
        <Field label="Week starts on">
          <OptionSelect
            value={weekStartsOn}
            onValueChange={(v) => setWeekStartsOn(v ?? "1")}
            options={WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))}
          />
        </Field>
        <Field label="Standup reminder">
          <Input type="time" value={standupReminder} onChange={(e) => setStandupReminder(e.target.value)} />
        </Field>
      </div>
      <div className="space-y-2 pt-1">
        <Toggle checked={storyPoints} onChange={setStoryPoints} label="Story points" hint="Show a story-points field on tasks." />
        <Toggle checked={sounds} onChange={setSounds} label="Sound effects" hint="Soft chimes on done, XP and badges. Off by default." />
        <Toggle checked={leaderboard} onChange={setLeaderboard} label="Weekly leaderboard" hint="Show the leaderboard on the Team page." />
        <Toggle
          checked={autoRollover}
          onChange={setAutoRollover}
          label="Auto-rollover cycles"
          hint="Stored for Phase 6. Rollover stays manual until the cron is wired up."
        />
      </div>
      <Button className="rounded-xl" disabled={saving} onClick={() => void save()}>
        Save workspace
      </Button>
    </Section>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3 py-2.5">
      <Checkbox checked={checked} onCheckedChange={(c) => onChange(c === true)} className="mt-0.5" />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

function StatusesSection() {
  const { meta, isLoading } = useWorkspaceMeta();
  const projectCount = meta.projects.length;
  const columnCount = meta.statuses.length;

  if (isLoading) return <Skeleton className="h-32 rounded-2xl" />;

  return (
    <Section
      title="Workflow columns"
      description="Each project has its own board columns. Edit them on the board or in project settings."
    >
      <p className="text-sm text-muted-foreground">
        {projectCount === 0
          ? "Create a project to get columns from a template."
          : `${columnCount} columns across ${projectCount} project${projectCount === 1 ? "" : "s"}. Open a project board → Edit columns.`}
      </p>
    </Section>
  );
}

function TemplatesSection() {
  const { workspace, me, isOwner } = useIdentity();
  const router = useRouter();
  const supabase = getBrowserSupabase();
  const onlyOwners = workspace.settings.only_owners_edit_columns === true;
  const [onlyOwnersLocal, setOnlyOwnersLocal] = useState(onlyOwners);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ColumnTemplate | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [drafts, setDrafts] = useState<ColumnDraft[]>([]);
  const [busy, setBusy] = useState(false);

  const { data: templates = [], isLoading, refetch } = useQuery({
    queryKey: ["column-templates", workspace.id],
    queryFn: () => fetchColumnTemplates(supabase, workspace.id),
    enabled: isOwner,
  });

  const issues = useMemo(() => validateColumnDrafts(drafts), [drafts]);

  if (!isOwner) return null;

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setDrafts(
      draftFromTemplateColumns([
        { name: "To Do", category: "todo", color: "#94A3B8", emoji: "📋" },
        { name: "In Progress", category: "in_progress", color: "#3B82F6", emoji: "🎬" },
        { name: "Done", category: "done", color: "#22C55E", emoji: "✅", shows_on_calendar: false },
      ]),
    );
    setEditorOpen(true);
  };

  const openEdit = (tpl: ColumnTemplate) => {
    setEditing(tpl);
    setName(tpl.name);
    setDescription(tpl.description ?? "");
    setDrafts(draftFromTemplateColumns(tpl.columns));
    setEditorOpen(true);
  };

  const saveTemplate = async () => {
    if (issues.length) {
      toast.error("Fix the column list before saving.");
      return;
    }
    if (!name.trim()) {
      toast.error("Give the template a name.");
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateColumnTemplate(supabase, editing.id, {
          name,
          description,
          emoji: editing.emoji ?? undefined,
          columns: drafts,
        });
        toast.success("Template updated");
      } else {
        await saveColumnTemplate(supabase, workspace.id, {
          name,
          description,
          columns: drafts,
          createdBy: me?.id ?? null,
        });
        toast.success("Template saved");
      }
      setEditorOpen(false);
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save template");
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async (tpl: ColumnTemplate) => {
    setBusy(true);
    try {
      await saveColumnTemplate(supabase, workspace.id, {
        name: `${tpl.name} copy`,
        description: tpl.description ?? undefined,
        emoji: tpl.emoji ?? undefined,
        columns: draftFromTemplateColumns(tpl.columns),
        createdBy: me?.id ?? null,
      });
      toast.success("Template duplicated");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't duplicate");
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = async (tpl: ColumnTemplate) => {
    try {
      await setDefaultColumnTemplate(supabase, workspace.id, tpl.id);
      toast.success(`${tpl.name} is the default for new projects`);
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't set default");
    }
  };

  const remove = async (tpl: ColumnTemplate) => {
    if (tpl.isBuiltin) {
      toast.error("Built-in templates can't be deleted");
      return;
    }
    if (!window.confirm(`Delete template “${tpl.name}”?`)) return;
    try {
      await deleteColumnTemplate(supabase, tpl.id);
      toast.success("Template deleted");
      await refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete");
    }
  };

  const saveOnlyOwners = async (value: boolean) => {
    setOnlyOwnersLocal(value);
    try {
      await setOnlyOwnersEditColumns(supabase, workspace.id, value, workspace.settings);
      toast.success(value ? "Only owners can edit columns" : "Project admins can edit columns");
      router.refresh();
    } catch (error) {
      setOnlyOwnersLocal(!value);
      toast.error(error instanceof Error ? error.message : "Couldn't update setting");
    }
  };

  return (
    <>
      <Section
        title="Board templates"
        description="Starting column sets for new projects. Only workspace owners manage these."
      >
        <Toggle
          checked={onlyOwnersLocal}
          onChange={(v) => void saveOnlyOwners(v)}
          label="Only owners edit columns"
          hint="When on, project admins lose column-edit rights. Owners always can."
        />
        {isLoading ? (
          <Skeleton className="h-24 rounded-xl" />
        ) : (
          <ul className="space-y-2">
            {templates.map((tpl) => (
              <li
                key={tpl.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2.5"
              >
                <span className="text-lg" aria-hidden>
                  {tpl.emoji ?? "📐"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {tpl.name}
                    {tpl.isDefault ? (
                      <span className="ml-2 text-xs font-medium text-amber-600">Default</span>
                    ) : null}
                    {tpl.isBuiltin ? (
                      <span className="ml-2 text-xs font-medium text-muted-foreground">Built-in</span>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {tpl.columns.length} columns
                    {tpl.description ? ` · ${tpl.description}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button variant="ghost" size="sm" className="rounded-lg" onClick={() => openEdit(tpl)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-lg"
                    title="Duplicate"
                    onClick={() => void duplicate(tpl)}
                    disabled={busy}
                  >
                    <Copy className="size-4" aria-hidden />
                  </Button>
                  {!tpl.isDefault ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-lg"
                      title="Set as default"
                      onClick={() => void makeDefault(tpl)}
                    >
                      <Star className="size-4" aria-hidden />
                    </Button>
                  ) : null}
                  {!tpl.isBuiltin ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-lg text-destructive"
                      title="Delete"
                      onClick={() => void remove(tpl)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Button className="rounded-xl" onClick={openCreate}>
          <Plus aria-hidden /> New template
        </Button>
      </Section>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit template" : "New template"}</DialogTitle>
            <DialogDescription>Name the set and arrange the columns new projects will start with.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className="grid gap-1.5 text-sm">
              <span className="font-semibold">Name</span>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ad campaign" maxLength={60} />
            </label>
            <label className="grid gap-1.5 text-sm">
              <span className="font-semibold">Description</span>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional short note"
                maxLength={120}
              />
            </label>
            <ColumnEditor drafts={drafts} onChange={setDrafts} compact />
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded-xl" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button className="rounded-xl" disabled={busy || issues.length > 0} onClick={() => void saveTemplate()}>
              {busy ? "Saving…" : "Save template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LabelsSection() {
  const { workspace } = useIdentity();
  const queryClient = useQueryClient();
  const { meta } = useWorkspaceMeta();
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[5]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) });

  return (
    <Section title="Labels" description="Tags shared across every project.">
      <ul className="space-y-2">
        {meta.labels.map((label) => (
          <li key={label.id} className="flex items-center gap-2">
            <input
              type="color"
              value={label.color}
              aria-label={`${label.name} colour`}
              className="size-8 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
              onChange={(e) =>
                void updateLabel(getBrowserSupabase(), label.id, { color: e.target.value })
                  .then(refresh)
                  .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't update"))
              }
            />
            <Input
              defaultValue={label.name}
              aria-label="Label name"
              className="h-8 flex-1"
              onBlur={(e) => {
                const next = e.target.value.trim();
                if (next && next !== label.name) {
                  void updateLabel(getBrowserSupabase(), label.id, { name: next })
                    .then(refresh)
                    .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't rename"));
                }
              }}
            />
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Delete ${label.name}`}
              onClick={() =>
                void deleteLabel(getBrowserSupabase(), label.id)
                  .then(refresh)
                  .then(() => toast.success("Label deleted"))
                  .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't delete"))
              }
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          void createLabel(getBrowserSupabase(), workspace.id, name.trim(), color)
            .then(() => {
              setName("");
              return refresh();
            })
            .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't add the label"));
        }}
      >
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          aria-label="New label colour"
          className="size-9 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
        />
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New label" className="max-w-xs" />
        <Button type="submit" variant="outline" className="rounded-xl" disabled={!name.trim()}>
          <Plus /> Add
        </Button>
      </form>
    </Section>
  );
}

function TypesSection() {
  const { workspace } = useIdentity();
  const router = useRouter();
  const prefs = readPrefs(workspace.settings);
  const [disabled, setDisabled] = useState(new Set(prefs.disabledTaskTypes));
  const [saving, setSaving] = useState(false);

  const toggle = (type: TaskType) => {
    setDisabled((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const settings = writePrefs(workspace.settings, {
        ...prefs,
        disabledTaskTypes: [...disabled],
      });
      await patchWorkspace(getBrowserSupabase(), workspace.id, { settings });
      toast.success("Task types saved");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="Task types" description="Untick a type to hide it from the picker. Existing tasks keep their type.">
      <div className="grid gap-2 sm:grid-cols-2">
        {TASK_TYPE_KEYS.map((type) => (
          <label key={type} className="flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
            <Checkbox checked={!disabled.has(type)} onCheckedChange={() => toggle(type)} />
            <span className="font-semibold">{TASK_TYPES[type].label}</span>
          </label>
        ))}
      </div>
      <Button className="rounded-xl" disabled={saving} onClick={() => void save()}>
        Save task types
      </Button>
    </Section>
  );
}

function ClientsProjectsSection() {
  return (
    <Section title="Clients and projects" description="Managed on their own page so the list stays one place.">
      <Button nativeButton={false} variant="outline" className="rounded-xl" render={<Link href="/projects" />}>
        <FolderKanban /> Open clients and projects
      </Button>
    </Section>
  );
}

function TrashSection() {
  const { workspace } = useIdentity();
  const queryClient = useQueryClient();
  const trashQuery = useQuery({
    queryKey: queryKeys.trash(workspace.id),
    queryFn: () => fetchTrash(getBrowserSupabase(), workspace.id),
  });

  const restore = async (item: TrashItem) => {
    try {
      await restoreTrashItem(getBrowserSupabase(), item);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.trash(workspace.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.tasks(workspace.id) }),
      ]);
      toast.success(`Restored ${item.label}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't restore");
    }
  };

  return (
    <Section title="Trash" description="Soft-deleted items from the last 30 days. Restore keeps their history.">
      {trashQuery.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : (trashQuery.data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">Trash is empty.</p>
      ) : (
        <ul className="space-y-1.5">
          {(trashQuery.data ?? []).map((item) => (
            <li key={`${item.kind}-${item.id}`} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm">
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold uppercase text-muted-foreground">{item.kind}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
              <span className="text-xs text-muted-foreground">{format(parseISO(item.deletedAt), "d MMM")}</span>
              <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void restore(item)}>
                <RotateCcw /> Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function ExportSection() {
  const { workspace } = useIdentity();
  const [busy, setBusy] = useState(false);

  const exportAll = async () => {
    setBusy(true);
    try {
      const data = await exportWorkspaceData(getBrowserSupabase(), workspace.id);
      downloadFile(`hoops-${workspace.name.toLowerCase().replace(/\s+/g, "-")}-export.json`, JSON.stringify(data, null, 2), "application/json");
      for (const [table, rows] of Object.entries(data)) {
        if (rows.length === 0) continue;
        const header = Object.keys(rows[0] as object);
        downloadCsv(
          `hoops-${table}`,
          header,
          rows.map((row) =>
            header.map((h) => {
              const value = (row as Record<string, unknown>)[h];
              return value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
            }),
          ),
        );
      }
      toast.success("Export started — check your downloads");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't export");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Data export" description="Download everything as JSON, plus a CSV per table.">
      <Button className="rounded-xl" disabled={busy} onClick={() => void exportAll()}>
        <Download /> {busy ? "Exporting…" : "Export workspace"}
      </Button>
    </Section>
  );
}

function EmailSettingsSection() {
  const { workspace, isAdmin } = useIdentity();
  const [testBusy, setTestBusy] = useState(false);
  const panelQuery = useQuery({
    queryKey: ["email-admin-panel", workspace.id],
    queryFn: async () => {
      const res = await getEmailAdminPanel(workspace.id);
      if (!res.ok) throw new Error(res.error);
      return res;
    },
    enabled: isAdmin,
  });

  if (!isAdmin) return null;

  const status = panelQuery.data?.status;
  const rows = panelQuery.data?.rows ?? [];

  const sendTest = async () => {
    setTestBusy(true);
    try {
      const res = await sendTestEmailToMe(workspace.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Test email sent — check your inbox");
      await panelQuery.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't send test email");
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <Section
      title="Email"
      description="Optional. Invites and task emails keep working in the app even when email is off."
    >
      {panelQuery.isPending ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : panelQuery.isError ? (
        <p className="text-sm text-muted-foreground">Could not load email settings.</p>
      ) : (
        <>
          <div className="rounded-xl border border-border px-3 py-3 text-sm">
            <div className="font-semibold">Status</div>
            <p className="mt-1 text-muted-foreground">{status?.label ?? "Not connected"}</p>
            {status?.from ? (
              <p className="mt-1 text-xs text-muted-foreground">Sending as {status.from}</p>
            ) : null}
          </div>

          {status?.status === "not_connected" ? (
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Create a free account at Resend.</li>
              <li>Create an API key and paste it in Vercel as RESEND_API_KEY, then Redeploy.</li>
              <li>
                Run the SQL file <code className="text-xs">supabase/EMAIL_SETUP.sql</code> once in
                Supabase.
              </li>
              <li>
                Full beginner steps:{" "}
                <a className="font-semibold text-foreground underline" href="/SETUP_EMAIL.md" target="_blank" rel="noreferrer">
                  SETUP_EMAIL.md
                </a>
                {" "}(also in the project folder).
              </li>
            </ol>
          ) : null}

          <Button className="rounded-xl" disabled={testBusy} onClick={() => void sendTest()}>
            {testBusy ? "Sending…" : "Send test email to me"}
          </Button>

          <div>
            <div className="mb-2 text-sm font-semibold">Last 10 emails</div>
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No emails yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"
                  >
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold uppercase text-muted-foreground">
                      {row.event_type}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{row.to_email}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-bold uppercase",
                        row.status === "sent" && "bg-emerald-500/15 text-emerald-700",
                        row.status === "failed" && "bg-rose-500/15 text-rose-700",
                        row.status === "pending" && "bg-amber-500/15 text-amber-700",
                        row.status === "skipped" && "bg-muted text-muted-foreground",
                      )}
                    >
                      {row.status}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {format(parseISO(row.created_at), "d MMM HH:mm")}
                    </span>
                    {row.last_error ? (
                      <span className="w-full truncate text-xs text-muted-foreground" title={row.last_error}>
                        {row.last_error}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </Section>
  );
}
