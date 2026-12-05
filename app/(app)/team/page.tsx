import type { Metadata } from "next";
import { Suspense } from "react";
import { TeamPage } from "@/components/team/team-page";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading the team</p>}>
      <TeamPage />
    </Suspense>
  );
}
