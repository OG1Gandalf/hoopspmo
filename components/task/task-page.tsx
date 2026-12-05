"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TaskDetail } from "./task-detail";

/** Full-page task view at /task/VEGA-12 (for sharing a link). */
export function TaskPage({ taskKey }: { taskKey: string }) {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/board" />}>
        <ArrowLeft aria-hidden /> Board
      </Button>
      <TaskDetail taskKey={taskKey} layout="page" onGone={() => router.push("/board")} />
    </div>
  );
}
