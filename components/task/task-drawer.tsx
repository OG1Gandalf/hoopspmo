"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { TaskDetail } from "./task-detail";

/** Slide-over task view, driven by ?task=VEGA-12 so it can be linked to and survives refresh. */
export function TaskDrawer() {
  const { openKey, closeTask } = useOpenTask();
  return (
    <Sheet open={openKey !== null} onOpenChange={(open) => !open && closeTask()}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-5 data-[side=right]:sm:max-w-2xl">
        <SheetTitle className="sr-only">{openKey ?? "Task"}</SheetTitle>
        <SheetDescription className="sr-only">Task details, comments and history</SheetDescription>
        {openKey ? <TaskDetail key={openKey} taskKey={openKey} layout="drawer" onGone={closeTask} /> : null}
      </SheetContent>
    </Sheet>
  );
}
