import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportsPage } from "@/components/reports/reports-page";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Crunching the numbers</p>}>
      <ReportsPage />
    </Suspense>
  );
}
