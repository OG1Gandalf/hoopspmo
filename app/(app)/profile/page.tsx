import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SetupScreen } from "@/components/fun/setup-screen";
import { ProfilePage } from "@/components/profile/profile-page";
import { Skeleton } from "@/components/ui/skeleton";
import { SetupError } from "@/lib/queries/errors";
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
  await connection();

  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const profile = await fetchOwnProfile(supabase, user.id);
    if (!profile) redirect("/onboarding");

    return <ProfilePage profile={profile} lastSignInAt={user.last_sign_in_at ?? null} />;
  } catch (error) {
    if (error instanceof SetupError) {
      return <SetupScreen kind={error.kind} detail={error.message} />;
    }
    throw error;
  }
}
