import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberProfile } from "@/components/team/member-profile";

export const metadata: Metadata = { title: "Team member" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<p className="pt-10 text-sm text-muted-foreground">Loading the profile</p>}>
      <MemberProfile userId={id} />
    </Suspense>
  );
}
