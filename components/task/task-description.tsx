"use client";

import type { Editor } from "@tiptap/react";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { RichEditor } from "@/components/editor/rich-editor";
import { Button } from "@/components/ui/button";
import { isDocEmpty } from "@/lib/mentions";
import { TASK_TYPES } from "@/lib/domain";
import { useTaskActions } from "@/lib/hooks/use-task-actions";
import type { Json } from "@/lib/supabase/database.types";
import { templateFor } from "@/lib/task-templates";
import type { TaskCard } from "@/lib/types";

type SaveState = "idle" | "saving" | "saved" | "error";

/** Description with debounced autosave (also saves on blur and when the drawer closes). */
export function TaskDescription({ task, description }: { task: TaskCard; description: Json | null }) {
  const { team } = useIdentity();
  const { updateTask } = useTaskActions();
  const [state, setState] = useState<SaveState>("idle");
  const [empty, setEmpty] = useState(() => isDocEmpty(description));
  const editorRef = useRef<Editor | null>(null);
  const pending = useRef<Json | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const taskRef = useRef(task);
  useEffect(() => {
    taskRef.current = task;
  });

  const people = useMemo(() => team.map((m) => ({ id: m.id, label: m.full_name })), [team]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const doc = pending.current;
    if (doc === null) return;
    pending.current = null;
    setState("saving");
    const ok = await updateTask(taskRef.current, { description: doc });
    setState(ok ? "saved" : "error");
  }, [updateTask]);

  // Don't lose the last keystrokes if the drawer closes mid-debounce.
  useEffect(
    () => () => {
      if (pending.current !== null) void flush();
    },
    [flush],
  );

  const onChange = (doc: Json) => {
    pending.current = doc;
    setEmpty(isDocEmpty(doc));
    setState("idle");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 800);
  };

  return (
    <section aria-labelledby="desc-heading" className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 id="desc-heading" className="text-sm font-extrabold">Description</h3>
        <span role="status" className="text-xs font-semibold text-muted-foreground">
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Couldn't save — try again" : ""}
        </span>
      </div>
      <RichEditor
        value={description}
        onChange={onChange}
        onBlur={() => void flush()}
        placeholder="Add details, links, references… type @ to mention someone"
        ariaLabel="Task description"
        people={people}
        editorRef={editorRef}
        toolbarExtra={
          empty ? (
            <Button
              type="button"
              size="xs"
              variant="secondary"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editorRef.current?.chain().focus().setContent(templateFor(task.type) as object, { emitUpdate: true }).run()}
            >
              <Sparkles aria-hidden /> Use {TASK_TYPES[task.type].label} template
            </Button>
          ) : null
        }
      />
    </section>
  );
}
