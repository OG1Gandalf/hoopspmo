"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { Download, FolderKanban, GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv, downloadFile } from "@/lib/csv";
import { TASK_TYPES } from "@/lib/domain";
import { setSoundsEnabled } from "@/lib/fun";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";
import { createLabel } from "@/lib/queries/task-details";
import {
  createStatus,
  deleteLabel,
  deleteStatus,
  exportWorkspaceData,
  fetchTrash,
  patchWorkspace,
  reorderStatuses,
  restoreTrashItem,
  updateLabel,
  updateStatus,
  type TrashItem,
} from "@/lib/queries/settings";
import { readPrefs, writePrefs } from "@/lib/settings";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import { TASK_TYPE_KEYS, type StatusCategory, type TaskType, type WorkflowStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const CATEGORIES: { value: StatusCategory; label: string }[] = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "review", label: "Review" },
  { value: "done", label: "Done" },
];
const COLORS = ["#94A3B8", "#38BDF8", "#F59E0B", "#EC4899", "#22C55E", "#7C3AED", "#F43F5E", "#0EA5E9"];

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Workspace, workflow, labels, trash and export.</p>
      </header>
      <WorkspaceSection />
      <StatusesSection />
      <LabelsSection />
      <TypesSection />
      <ClientsProjectsSection />
      <TrashSection />
      <ExportSection />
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
  const { workspace } = useIdentity();
  const queryClient = useQueryClient();
  const { meta, isLoading } = useWorkspaceMeta();
  const statuses = useMemo(
    () => meta.statuses.filter((s) => s.projectId === null).sort((a, b) => a.position - b.position),
    [meta.statuses],
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.meta(workspace.id) });

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = statuses.findIndex((s) => s.id === active.id);
    const to = statuses.findIndex((s) => s.id === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(statuses, from, to).map((s) => s.id);
    void reorderStatuses(getBrowserSupabase(), next)
      .then(refresh)
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't reorder"));
  };

  const add = async () => {
    try {
      await createStatus(getBrowserSupabase(), workspace.id, {
        name: "New column",
        color: COLORS[statuses.length % COLORS.length],
        category: "todo",
        position: statuses.length,
        wipLimit: null,
      });
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't add the column");
    }
  };

  if (isLoading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <Section title="Workflow columns" description="Workspace defaults. Drag to reorder. Delete only when empty.">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={statuses.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {statuses.map((status) => (
              <StatusRow key={status.id} status={status} onChanged={refresh} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <Button variant="outline" className="rounded-xl" onClick={() => void add()}>
        <Plus /> Add column
      </Button>
    </Section>
  );
}

function StatusRow({ status, onChanged }: { status: WorkflowStatus; onChanged: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: status.id });
  const [name, setName] = useState(status.name);
  const [wip, setWip] = useState(status.wipLimit?.toString() ?? "");

  const save = async (patch: Parameters<typeof updateStatus>[2]) => {
    try {
      await updateStatus(getBrowserSupabase(), status.id, patch);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update");
    }
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex flex-wrap items-center gap-2 rounded-xl border border-border p-2", isDragging && "opacity-70 shadow-md")}
    >
      <button type="button" className="cursor-grab text-muted-foreground touch-none" aria-label="Reorder" {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <input
        type="color"
        value={status.color}
        aria-label="Colour"
        className="size-8 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
        onChange={(e) => void save({ color: e.target.value })}
      />
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name.trim() && name !== status.name) void save({ name: name.trim() });
        }}
        className="h-8 min-w-[8rem] flex-1"
        aria-label="Column name"
      />
      <OptionSelect
        size="sm"
        className="w-32"
        aria-label="Category"
        value={status.category}
        onValueChange={(v) => v && void save({ category: v as StatusCategory })}
        options={CATEGORIES}
      />
      <Input
        value={wip}
        onChange={(e) => setWip(e.target.value)}
        onBlur={() => {
          const next = wip.trim() === "" ? null : Math.max(1, Number(wip));
          if (next !== status.wipLimit && !Number.isNaN(next as number)) void save({ wipLimit: next });
        }}
        placeholder="WIP"
        aria-label="WIP limit"
        className="h-8 w-16"
      />
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label="Delete column"
        onClick={() =>
          void deleteStatus(getBrowserSupabase(), status.id)
            .then(onChanged)
            .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't delete"))
        }
      >
        <Trash2 />
      </Button>
    </li>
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
