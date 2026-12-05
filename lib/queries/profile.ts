import type { Supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";
import { parseNotificationPrefs, type NotificationPrefs } from "@/lib/profile/schema";
import { unwrap } from "./errors";

export type OwnProfile = {
  id: string;
  authUserId: string | null;
  email: string | null;
  fullName: string;
  avatarUrl: string | null;
  googleAvatarUrl: string | null;
  roleTitle: string | null;
  emojiStatus: string | null;
  bio: string | null;
  phoneWhatsapp: string | null;
  timezone: string;
  workStart: string;
  workEnd: string;
  notificationPrefs: NotificationPrefs;
  xp: number;
  currentStreak: number;
  longestStreak: number;
  createdAt: string;
  onboardingStep: number;
  onboardingCompletedAt: string | null;
  termsAcceptedAt: string | null;
};

const PUBLIC_SELECT =
  "id, auth_user_id, full_name, avatar_url, google_avatar_url, role_title, emoji_status, bio, timezone, work_start, work_end, xp, current_streak, longest_streak, created_at, onboarding_step, onboarding_completed_at, terms_accepted_at";

type PrivatePayload = {
  email?: string | null;
  phone_whatsapp?: string | null;
  whatsapp_number?: string | null;
  notification_prefs?: Json;
};

async function loadPrivate(supabase: Supabase): Promise<PrivatePayload> {
  const { data, error } = await supabase.rpc("get_my_private_profile");
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  return data as PrivatePayload;
}

function mapRow(
  r: {
    id: string;
    auth_user_id: string | null;
    full_name: string;
    avatar_url: string | null;
    google_avatar_url: string | null;
    role_title: string | null;
    emoji_status: string | null;
    bio: string | null;
    timezone: string;
    work_start: string;
    work_end: string;
    xp: number;
    current_streak: number;
    longest_streak: number;
    created_at: string;
    onboarding_step: number;
    onboarding_completed_at: string | null;
    terms_accepted_at: string | null;
  },
  priv: PrivatePayload,
): OwnProfile {
  return {
    id: r.id,
    authUserId: r.auth_user_id,
    email: priv.email ?? null,
    fullName: r.full_name,
    avatarUrl: r.avatar_url,
    googleAvatarUrl: r.google_avatar_url,
    roleTitle: r.role_title,
    emojiStatus: r.emoji_status,
    bio: r.bio,
    phoneWhatsapp: priv.phone_whatsapp ?? priv.whatsapp_number ?? null,
    timezone: r.timezone,
    workStart: r.work_start.slice(0, 5),
    workEnd: r.work_end.slice(0, 5),
    notificationPrefs: parseNotificationPrefs(priv.notification_prefs),
    xp: r.xp,
    currentStreak: r.current_streak,
    longestStreak: r.longest_streak,
    createdAt: r.created_at,
    onboardingStep: r.onboarding_step,
    onboardingCompletedAt: r.onboarding_completed_at,
    termsAcceptedAt: r.terms_accepted_at,
  };
}

export async function fetchOwnProfile(supabase: Supabase, authUserId: string): Promise<OwnProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PUBLIC_SELECT)
    .or(`id.eq.${authUserId},auth_user_id.eq.${authUserId}`)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const priv = await loadPrivate(supabase);
  return mapRow(data, priv);
}

export async function fetchOwnProfileById(supabase: Supabase, profileId: string): Promise<OwnProfile> {
  const row = unwrap(
    await supabase.from("profiles").select(PUBLIC_SELECT).eq("id", profileId).is("deleted_at", null).maybeSingle(),
    "your profile",
  );
  if (!row) throw new Error("Profile not found");
  const priv = await loadPrivate(supabase);
  return mapRow(row, priv);
}
