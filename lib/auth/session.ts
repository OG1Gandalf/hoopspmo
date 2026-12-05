import "server-only";

import { cache } from "react";
import { SetupError } from "@/lib/queries/errors";
import { createServerSupabase } from "@/lib/supabase/server";

export type SessionProfile = {
  id: string;
  authUserId: string;
  email: string | null;
  fullName: string;
  avatarUrl: string | null;
  roleTitle: string | null;
  emojiStatus: string | null;
  currentStreak: number;
  xp: number;
  onboardingCompletedAt: string | null;
};

/** Validated auth user + linked profile for this request. */
export const getSessionProfile = cache(async (): Promise<SessionProfile | null> => {
  let supabase;
  try {
    supabase = await createServerSupabase();
  } catch (error) {
    if (error instanceof SetupError) return null;
    throw error;
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, auth_user_id, full_name, avatar_url, role_title, emoji_status, current_streak, xp, onboarding_completed_at")
    .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
    .is("deleted_at", null)
    .maybeSingle();

  if (!data) return null;

  return {
    id: data.id,
    authUserId: data.auth_user_id ?? user.id,
    email: user.email ?? null,
    fullName: data.full_name,
    avatarUrl: data.avatar_url,
    roleTitle: data.role_title,
    emojiStatus: data.emoji_status,
    currentStreak: data.current_streak,
    xp: data.xp,
    onboardingCompletedAt: data.onboarding_completed_at,
  };
});
