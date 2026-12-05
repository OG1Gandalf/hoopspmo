import type { Metadata } from "next";
import { Suspense } from "react";
import { CyclePage } from "@/components/cycles/cycle-page";

export const metadata: Metadata = { title: "Weekly Cycle" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading cycles</p>}>
      <CyclePage />
    </Suspense>
  );
}
