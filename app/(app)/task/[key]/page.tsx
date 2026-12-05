import type { Metadata } from "next";
import { Suspense } from "react";
import { TaskPage } from "@/components/task/task-page";

export const metadata: Metadata = { title: "Task" };

export default function Page({ params }: { params: Promise<{ key: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading task…</p>}>
      <TaskRoute params={params} />
    </Suspense>
  );
}

async function TaskRoute({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <TaskPage taskKey={decodeURIComponent(key)} />;
}
