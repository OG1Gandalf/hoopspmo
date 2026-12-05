"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { TypeIcon } from "@/components/glyphs";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { PRIORITIES } from "@/lib/domain";
import { formatDuration, parseDuration } from "@/lib/duration";
import { DUE_TONE_CLASS, dueInfo } from "@/lib/due";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { PRIORITY_KEYS, type TaskCard, type TaskPriority, type TeamMember } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  task: TaskCard;
  selected: boolean;
  onToggle: (event: MouseEvent) => void;
  onOpen: () => void;
  sortable: boolean;
  stripColor: string;
  assignee: TeamMember | undefined;
  team: TeamMember[];
  today: string;
  isDone: boolean;
  statusName: string;
};

export function BacklogRow({
  task,
  selected,
  onToggle,
  onOpen,
  sortable,
  stripColor,
  assignee,
  team,
  today,
  isDone,
  statusName,
}: Props) {
  const { updateTask } = useTaskActions();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !sortable,
    data: { zone: task.cycleId ? "cycle" : "backlog", task },
  });
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [estimateDraft, setEstimateDraft] = useState<string | null>(null);
  const title = titleDraft ?? task.title;
  const estimate = estimateDraft ?? formatDuration(task.estimateMinutes);

  const due = dueInfo(task.dueDate, today, isDone);
  const style = { transform: CSS.Transform.toString(transform), transition };

  const saveTitle = () => {
    const next = title.trim();
    setTitleDraft(null);
    if (!next || next === task.title) return;
    void updateTask(task, { title: next });
  };

  const saveEstimate = () => {
    const text = estimate.trim();
    setEstimateDraft(null);
    if (!text) {
      if (task.estimateMinutes !== null) void updateTask(task, { estimateMinutes: null });
      return;
    }
    const minutes = parseDuration(text);
    if (minutes === null || minutes === task.estimateMinutes) return;
    void updateTask(task, { estimateMinutes: minutes });
  };

  const onTitleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key === "Escape") {
      setTitleDraft(null);
      event.currentTarget.blur();
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "grid min-w-[54rem] grid-cols-[auto_auto_auto_minmax(10rem,1fr)_7rem_8rem_6rem_8rem] items-center gap-2 rounded-xl border border-transparent bg-card px-2 py-1.5 text-sm",
        selected && "border-primary/40 bg-primary/5",
        isDragging && "z-10 opacity-70 shadow-md",
      )}
    >
      <Checkbox
        checked={selected}
        onCheckedChange={() => {}}
        onClick={(event) => {
          event.stopPropagation();
          onToggle(event);
        }}
        aria-label={`Select ${task.key}`}
      />
      <button
        type="button"
        className={cn(
          "grid size-7 shrink-0 cursor-grab place-items-center rounded-md text-muted-foreground touch-none",
          !sortable && "invisible",
        )}
        aria-label={`Reorder ${task.key}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="flex items-center gap-2 text-left"
        title={statusName}
      >
        <span
          className="grid size-7 place-items-center rounded-lg"
          style={{ backgroundColor: `color-mix(in oklab, ${stripColor} 18%, transparent)` }}
        >
          <TypeIcon type={task.type} className="size-4" />
        </span>
        <span className="font-semibold tabular-nums text-muted-foreground">{task.key}</span>
      </button>
      <Input
        value={title}
        onChange={(e) => setTitleDraft(e.target.value)}
        onBlur={saveTitle}
        onKeyDown={onTitleKey}
        aria-label="Title"
        className={cn("h-8 border-transparent bg-transparent shadow-none", isDone && "text-muted-foreground line-through")}
      />
      <OptionSelect
        aria-label="Priority"
        size="sm"
        value={task.priority}
        onValueChange={(value) => {
          if (value) void updateTask(task, { priority: value as TaskPriority });
        }}
        options={PRIORITY_KEYS.map((key) => ({ value: key, label: PRIORITIES[key].label }))}
      />
      <OptionSelect
        aria-label="Assignee"
        size="sm"
        value={task.assigneeId}
        onValueChange={(assigneeId) => void updateTask(task, { assigneeId })}
        noneLabel="Unassigned"
        options={team.map((m) => ({
          value: m.id,
          label: (
            <span className="flex items-center gap-1.5">
              <PersonAvatar person={m} size="sm" />
              {m.full_name}
            </span>
          ),
        }))}
      />
      <Input
        value={estimate}
        onChange={(e) => setEstimateDraft(e.target.value)}
        onBlur={saveEstimate}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        placeholder="est."
        aria-label="Estimate"
        className="h-8"
      />
      <div className="flex items-center gap-1">
        <Input
          type="date"
          value={task.dueDate ?? ""}
          onChange={(e) => void updateTask(task, { dueDate: e.target.value || null })}
          aria-label="Due date"
          className="h-8"
        />
        {due ? <span className={cn("sr-only", DUE_TONE_CLASS[due.tone])}>{due.text}</span> : null}
        {assignee ? <span className="sr-only">Assigned to {assignee.full_name}</span> : null}
      </div>
    </div>
  );
}
