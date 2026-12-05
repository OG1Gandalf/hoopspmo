import type { Metadata } from "next";
import { Suspense } from "react";
import { WeeklyReport } from "@/components/reports/weekly-report";

export const metadata: Metadata = { title: "Weekly report" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Putting the report together</p>}>
      <WeeklyReport />
    </Suspense>
  );
}
