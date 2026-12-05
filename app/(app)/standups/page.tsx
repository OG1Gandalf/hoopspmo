import type { Metadata } from "next";
import { Suspense } from "react";
import { StandupsPage } from "@/components/standups/standups-page";

export const metadata: Metadata = { title: "Standups" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading standups</p>}>
      <StandupsPage />
    </Suspense>
  );
}
