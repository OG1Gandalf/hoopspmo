"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion, useReducedMotion } from "framer-motion";
import { CheckSquare, MessageSquare, Paperclip } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { PlatformIcon, TypeIcon } from "@/components/glyphs";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { DUE_TONE_CLASS, dueInfo } from "@/lib/due";
import { PLATFORMS, PRIORITIES, TASK_TYPES } from "@/lib/domain";
import { useIsFlashing } from "@/lib/flash-store";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import { PRIORITY_KEYS, type Label, type TaskCard, type TeamMember } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TaskCardMenu } from "./task-card-menu";

export type CardPosition = { laneKey: string; statusId: string; column: number; row: number };

type ViewProps = {
  task: TaskCard;
  stripColor: string;
  assignee: TeamMember | undefined;
  labels: Label[];
  today: string;
  isDone: boolean;
  menu?: React.ReactNode;
  className?: string;
};

const PRIORITY_CHIP: Record<string, string> = {
  urgent: "bg-hot text-hot-foreground",
  high: "bg-primary text-primary-foreground",
  medium: "bg-muted text-muted-foreground",
  low: "bg-muted text-muted-foreground",
};

/** Tiny outlined chip, like the "Wifi / Socket" chips in the reference. */
const metaChip = "inline-flex items-center gap-1 rounded-lg border border-border px-1.5 py-0.5 tabular-nums";

/** The card's look; used both in the column and in the drag overlay. */
export function TaskCardView({ task, stripColor, assignee, labels, today, isDone, menu, className }: ViewProps) {
  const type = TASK_TYPES[task.type];
  const priority = PRIORITIES[task.priority];
  const due = dueInfo(task.dueDate, today, isDone);

  return (
    <div
      className={cn(
        "relative flex gap-2.5 rounded-2xl border border-border bg-card p-3.5 shadow-xs transition-shadow hover:shadow-md",
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex items-center gap-2 text-xs">
          <span
            aria-hidden
            title={type.label}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-base leading-none"
            style={{ backgroundColor: `color-mix(in oklab, ${stripColor} 18%, transparent)` }}
          >
            <TypeIcon type={task.type} className="size-4" />
          </span>
          <span className="font-semibold tabular-nums text-muted-foreground">{task.key}</span>
          <span
            title={`${priority.label} priority`}
            className={cn("ml-auto rounded-md px-1.5 py-0.5 text-[0.65rem] font-semibold", PRIORITY_CHIP[task.priority])}
          >
            {priority.label}
          </span>
          {menu}
        </div>

        <p className={cn("line-clamp-3 text-[0.9rem] font-semibold leading-snug", isDone && "text-muted-foreground line-through")}>
          {task.title}
        </p>

        {labels.length > 0 ? (
          <ul className="flex flex-wrap gap-1">
            {labels.map((label) => (
              <li
                key={label.id}
                className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-0.5 text-[0.7rem] font-semibold"
              >
                <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: label.color }} />
                {label.name}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex items-center gap-1.5 text-[0.7rem] font-medium text-muted-foreground">
          {due ? <span className={cn(metaChip, "font-semibold", DUE_TONE_CLASS[due.tone])}>{due.text}</span> : null}
          {task.subtasksTotal > 0 ? (
            <span className={metaChip} title="Subtasks done">
              <CheckSquare className="size-3.5" aria-hidden />
              {task.subtasksDone}/{task.subtasksTotal}
            </span>
          ) : null}
          {task.commentCount > 0 ? (
            <span className={metaChip} title="Comments">
              <MessageSquare className="size-3.5" aria-hidden />
              {task.commentCount}
            </span>
          ) : null}
          {task.attachmentCount > 0 ? (
            <span className={metaChip} title="Attachments">
              <Paperclip className="size-3.5" aria-hidden />
              {task.attachmentCount}
            </span>
          ) : null}
          {task.platform ? (
            <span className={metaChip} title={PLATFORMS[task.platform].label} aria-label={PLATFORMS[task.platform].label}>
              <PlatformIcon platform={task.platform} className="size-3.5" />
            </span>
          ) : null}
          <span className="ml-auto">
            {assignee ? (
              <span title={assignee.full_name}>
                <PersonAvatar person={assignee} size="sm" />
              </span>
            ) : (
              <span
                title="Unassigned"
                className="grid size-6 place-items-center rounded-full border border-dashed border-border text-[0.65rem]"
              >
                ?
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

type SortableProps = Omit<ViewProps, "menu" | "className"> & {
  position: CardPosition;
  onOpen: (task: TaskCard) => void;
  meId: string | null;
};

const PRIORITY_BY_DIGIT: Record<string, (typeof PRIORITY_KEYS)[number]> = {
  "1": "urgent",
  "2": "high",
  "3": "medium",
  "4": "low",
};

/** A draggable, keyboard-friendly card inside a column. */
export function SortableTaskCard({ position, onOpen, meId, ...view }: SortableProps) {
  const { task } = view;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: "task", task, laneKey: position.laneKey, statusId: position.statusId },
  });
  const { updateTask } = useTaskActions();
  const flashing = useIsFlashing(task.id);
  const reduceMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      onOpen(task);
    } else if (event.key.toLowerCase() === "a" && meId) {
      event.preventDefault();
      void updateTask(task, { assigneeId: meId });
    } else if (PRIORITY_BY_DIGIT[event.key]) {
      event.preventDefault();
      void updateTask(task, { priority: PRIORITY_BY_DIGIT[event.key] });
    }
  };

  return (
    // The outer element animates position changes (e.g. a teammate moving a card);
    // the inner one carries dnd-kit's drag transform.
    <motion.li layout={reduceMotion ? false : "position"} transition={{ type: "spring", stiffness: 500, damping: 40 }} className="list-none">
      <div
        ref={setNodeRef}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-label={`${task.key} ${task.title}`}
        data-card-id={task.id}
        data-lane={position.laneKey}
        data-col={position.column}
        data-row={position.row}
        onClick={() => onOpen(task)}
        onKeyDown={(event) => {
          listeners?.onKeyDown?.(event);
          onKeyDown(event);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          setMenuOpen(true);
        }}
        className={cn(
          "cursor-grab touch-manipulation rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/60 active:cursor-grabbing",
          isDragging && "opacity-40",
          flashing && "animate-pulse ring-2 ring-primary",
        )}
      >
        <TaskCardView
          {...view}
          menu={<TaskCardMenu task={task} open={menuOpen} onOpenChange={setMenuOpen} className="-mr-1" />}
        />
      </div>
    </motion.li>
  );
}
