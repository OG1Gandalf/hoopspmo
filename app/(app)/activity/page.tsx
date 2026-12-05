import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityPage } from "@/components/activity/activity-page";

export const metadata: Metadata = { title: "Activity" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading the log</p>}>
      <ActivityPage />
    </Suspense>
  );
}
