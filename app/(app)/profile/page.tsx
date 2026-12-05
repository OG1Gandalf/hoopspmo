import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfilePage } from "@/components/profile/profile-page";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchOwnProfile } from "@/lib/queries/profile";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My profile" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-3xl rounded-2xl" />}>
      <ProfileLoader />
    </Suspense>
  );
}

async function ProfileLoader() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const profile = await fetchOwnProfile(supabase, user.id);
  if (!profile) redirect("/onboarding");

  return <ProfilePage profile={profile} lastSignInAt={user.last_sign_in_at ?? null} />;
}
