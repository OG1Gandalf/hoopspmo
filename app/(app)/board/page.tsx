import type { Metadata } from "next";
import { Suspense } from "react";
import { BoardPage } from "@/components/board/board-page";
import { BoardSkeleton } from "@/components/board/board-skeleton";

export const metadata: Metadata = { title: "Board" };

export default function Page() {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <BoardPage projectId={null} />
    </Suspense>
  );
}
