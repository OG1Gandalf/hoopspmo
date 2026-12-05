import type { Metadata } from "next";
import { Suspense } from "react";
import { TimesheetPage } from "@/components/time/timesheet-page";

export const metadata: Metadata = { title: "Time" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading timesheet</p>}>
      <TimesheetPage />
    </Suspense>
  );
}
