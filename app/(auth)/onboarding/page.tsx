import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/auth/onboarding-wizard";
import { SetupScreen } from "@/components/fun/setup-screen";
import { SetupError } from "@/lib/queries/errors";
import { createServerSupabase } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  await connection();

  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login");

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url, role_title, emoji_status, onboarding_step, onboarding_completed_at")
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .is("deleted_at", null)
      .maybeSingle();

    if (!profile) redirect("/login?error=exchange");
    if (profile.onboarding_completed_at) redirect("/home");

    const { data: priv } = await supabase.rpc("get_my_private_profile");
    const phone =
      priv && typeof priv === "object" && !Array.isArray(priv)
        ? ((priv as { phone_whatsapp?: string | null }).phone_whatsapp ?? null)
        : null;

    return (
      <OnboardingWizard
        profile={{
          id: profile.id,
          fullName: profile.full_name,
          avatarUrl: profile.avatar_url,
          roleTitle: profile.role_title,
          emojiStatus: profile.emoji_status,
          phoneWhatsapp: phone,
          onboardingStep: profile.onboarding_step || 1,
        }}
      />
    );
  } catch (error) {
    if (error instanceof SetupError) {
      return <SetupScreen kind={error.kind} detail={error.message} />;
    }
    throw error;
  }
}
