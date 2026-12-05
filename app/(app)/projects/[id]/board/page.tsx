import type { Metadata } from "next";
import { Suspense } from "react";
import { BoardPage } from "@/components/board/board-page";
import { BoardSkeleton } from "@/components/board/board-skeleton";

export const metadata: Metadata = { title: "Project board" };

export default function Page({ params }: PageProps<"/projects/[id]/board">) {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <ProjectBoard params={params} />
    </Suspense>
  );
}

async function ProjectBoard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BoardPage projectId={id} />;
}
