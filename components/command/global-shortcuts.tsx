"use client";

import { Plus } from "lucide-react";
import { useEffect } from "react";
import { useNewTask } from "@/components/task/new-task-provider";
import { Button } from "@/components/ui/button";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** "C" opens the new-task dialog from anywhere, plus the floating "+" button. */
export function GlobalShortcuts() {
  const { openNewTask } = useNewTask();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "c" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target) || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      openNewTask();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openNewTask]);

  return (
    <Button
      size="icon-lg"
      aria-label="New task (C)"
      title="New task (C)"
      onClick={() => openNewTask()}
      className="fixed bottom-24 right-4 z-40 size-14 rounded-full shadow-lg md:bottom-6 md:right-6 print:hidden"
    >
      <Plus className="size-6" aria-hidden />
    </Button>
  );
}
