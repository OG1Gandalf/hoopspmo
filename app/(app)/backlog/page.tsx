import type { Metadata } from "next";
import { Suspense } from "react";
import { BacklogPage } from "@/components/backlog/backlog-page";

export const metadata: Metadata = { title: "Backlog" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading backlog</p>}>
      <BacklogPage />
    </Suspense>
  );
}
